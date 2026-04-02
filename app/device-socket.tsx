import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Alert,
    Keyboard,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
    View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Text } from '@/components/Themed';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { usePodSocket } from '@/hooks/usePodSocket';
import { apiClient } from '@/services/apiClient';
import { SOCKET_URL } from '@/services/socket/config';
import type { SocketIdentity } from '@/services/socket/types';
import { formatDateTimeVN } from '@/utils/dateTime';

export default function DeviceSocketScreen() {
    const { deviceId, podId, deviceName, podCode } = useLocalSearchParams<{
        deviceId?: string;
        podId?: string;
        deviceName?: string;
        podCode?: string;
    }>();

    const scheme = useColorScheme() ?? 'light';
    const theme = Colors[scheme];
    const styles = useMemo(() => createStyles(theme), [theme]);

    const identity = useMemo<SocketIdentity | null>(() => {
        if (!deviceId || !podId) {
            return null;
        }

        return {
            device_id: String(deviceId),
            pod_id: String(podId),
        };
    }, [deviceId, podId]);

    const {
        connectionStatus,
        currentQr,
        lastUpdatedAt,
        error,
        displayMode,
        checkinSession,
        sessionRemainingSeconds,
        doorUnlockStatus,
        switchToQrMode,
        switchToKeypadMode,
    } = usePodSocket({
        identity,
        autoConnect: true,
    });

    const [keypadCode, setKeypadCode] = useState('');
    const [keyboardHeight, setKeyboardHeight] = useState(0);
    const [openDoorError, setOpenDoorError] = useState<string | null>(null);
    const [isOpeningDoor, setIsOpeningDoor] = useState(false);
    const keypadInputRef = useRef<TextInput>(null);
    const scrollRef = useRef<ScrollView>(null);
    const lastUnlockAlertKeyRef = useRef('');

    const handleChangeKeypadCode = useCallback((value: string) => {
        const digitsOnly = value.replace(/\D/g, '').slice(0, 6);
        setKeypadCode(digitsOnly);
    }, []);

    const sessionRemainingLabel = useMemo(() => {
        const minutes = Math.floor(sessionRemainingSeconds / 60);
        const seconds = sessionRemainingSeconds % 60;
        return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    }, [sessionRemainingSeconds]);

    const handleOpenDoor = useCallback(async () => {
        if (!identity?.pod_id) {
            setOpenDoorError('Missing pod_id.');
            return;
        }

        if (keypadCode.length !== 6) {
            setOpenDoorError('Key token must be 6 digits.');
            return;
        }

        try {
            setIsOpeningDoor(true);
            setOpenDoorError(null);

            await apiClient.post('/doors/open-door', {
                pod_id: identity.pod_id,
                key_token: keypadCode,
            });
            setKeypadCode('');
        } catch (openDoorRequestError) {
            const message =
                openDoorRequestError instanceof Error
                    ? openDoorRequestError.message
                    : 'Failed to call open-door API.';
            setOpenDoorError(message);
        } finally {
            setIsOpeningDoor(false);
        }
    }, [identity?.pod_id, keypadCode]);

    useEffect(() => {
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

        const showSub = Keyboard.addListener(showEvent, (event) => {
            setKeyboardHeight(event.endCoordinates?.height ?? 0);
        });

        const hideSub = Keyboard.addListener(hideEvent, () => {
            setKeyboardHeight(0);
        });

        return () => {
            showSub.remove();
            hideSub.remove();
        };
    }, []);

    useEffect(() => {
        if (!doorUnlockStatus?.message) {
            return;
        }

        const alertKey = `${doorUnlockStatus.requested_at}-${doorUnlockStatus.type}-${doorUnlockStatus.message}`;
        if (lastUnlockAlertKeyRef.current === alertKey) {
            return;
        }

        lastUnlockAlertKeyRef.current = alertKey;
        Alert.alert(
            doorUnlockStatus.type === 'success' ? 'Open Door Success' : 'Open Door Status',
            doorUnlockStatus.message
        );
    }, [doorUnlockStatus]);

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={24}>
            <ScrollView
                ref={scrollRef}
                style={styles.container}
                contentContainerStyle={[
                    styles.content,
                    {
                        paddingBottom: Math.max(42, keyboardHeight + 42),
                    },
                ]}
                keyboardShouldPersistTaps="handled">
                <Text style={styles.title}>Device Socket</Text>
                <Text style={styles.subtitle}>Socket URL: {SOCKET_URL}</Text>

                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Selected Device</Text>
                    <Text style={styles.meta}>Device name: {deviceName ? String(deviceName) : 'N/A'}</Text>
                    <Text style={styles.meta}>Pod code: {podCode ? String(podCode) : 'N/A'}</Text>
                    <Text style={styles.meta}>Device ID: {identity?.device_id ?? 'N/A'}</Text>
                    <Text style={styles.meta}>Pod ID: {identity?.pod_id ?? 'N/A'}</Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Connection</Text>
                    <View style={styles.rowBetween}>
                        <Text style={styles.label}>Status</Text>
                        <View style={[styles.statusBadge, { backgroundColor: statusColor(connectionStatus, theme) }]}>
                            <Text style={styles.statusText}>{connectionStatus.toUpperCase()}</Text>
                        </View>
                    </View>
                    <Text style={styles.meta}>Last updated at (VN): {formatDateTimeVN(lastUpdatedAt)}</Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Checkin view</Text>
                    {displayMode === 'keypad' ? (
                        <>
                            <View style={styles.keypadWrap}>
                                <Text style={styles.keypadTitle}>KEYPAD MODE</Text>
                                <Text style={styles.keypadHint}>Hide QR and show keypad on pod display.</Text>
                                <Text style={styles.countdownLabel}>Session expires in</Text>
                                <Text style={styles.countdownValue}>{sessionRemainingLabel}</Text>
                            </View>
                            <Pressable
                                style={styles.pinBoxesRow}
                                onPress={() => keypadInputRef.current?.focus()}>
                                {Array.from({ length: 6 }).map((_, index) => {
                                    const digit = keypadCode[index] ?? '';
                                    const isActive = index === keypadCode.length && keypadCode.length < 6;

                                    return (
                                        <View
                                            key={`digit-${index}`}
                                            style={[
                                                styles.pinBox,
                                                isActive ? styles.pinBoxActive : null,
                                                digit ? styles.pinBoxFilled : null,
                                            ]}>
                                            <Text style={styles.pinDigit}>{digit}</Text>
                                        </View>
                                    );
                                })}
                            </Pressable>
                            <TextInput
                                ref={keypadInputRef}
                                value={keypadCode}
                                onChangeText={handleChangeKeypadCode}
                                onFocus={() => {
                                    setTimeout(() => {
                                        scrollRef.current?.scrollToEnd({ animated: true });
                                    }, 120);
                                }}
                                keyboardType="number-pad"
                                maxLength={6}
                                style={styles.hiddenInput}
                            />
                            <Text style={styles.meta}>Customer: {checkinSession?.customer_name || 'N/A'}</Text>
                            <Text style={styles.meta}>Booking ID: {checkinSession?.booking_id || 'N/A'}</Text>
                            <Pressable
                                style={[
                                    styles.openDoorButton,
                                    (isOpeningDoor || keypadCode.length !== 6) ? styles.openDoorButtonDisabled : null,
                                ]}
                                onPress={handleOpenDoor}
                                disabled={isOpeningDoor || keypadCode.length !== 6}>
                                <Text style={styles.openDoorButtonText}>
                                    {isOpeningDoor ? 'Opening...' : 'Open'}
                                </Text>
                            </Pressable>
                            {doorUnlockStatus?.message ? (
                                <Text
                                    style={[
                                        styles.unlockStatusText,
                                        doorUnlockStatus.type === 'success'
                                            ? styles.unlockStatusSuccess
                                            : styles.unlockStatusError,
                                    ]}>
                                    Status: {doorUnlockStatus.message}
                                </Text>
                            ) : null}
                            {openDoorError ? <Text style={styles.unlockStatusError}>Status: {openDoorError}</Text> : null}
                            <Pressable style={styles.physicalButton} onPress={switchToQrMode}>
                                <Text style={styles.physicalButtonText}>Back to QR (Physical Button)</Text>
                            </Pressable>
                        </>
                    ) : (
                        <>
                            {currentQr?.qr_token ? (
                                <View style={styles.qrWrap}>
                                    <QRCode value={currentQr.qr_token} size={170} backgroundColor="white" color="black" />
                                </View>
                            ) : (
                                <View style={styles.qrPlaceholder}>
                                    <Text style={styles.qrPlaceholderText}>Chua co QR token</Text>
                                </View>
                            )}
                            <Text style={styles.meta}>Expires at (VN): {formatDateTimeVN(currentQr?.expires_at)}</Text>
                            <Text style={styles.meta}>Is active: {String(currentQr?.is_active ?? false)}</Text>
                            <Pressable style={styles.switchToKeypadButton} onPress={() => switchToKeypadMode(300)}>
                                <Text style={styles.switchToKeypadButtonText}>Switch to Keypad</Text>
                            </Pressable>
                        </>
                    )}
                </View>

                {error ? (
                    <View style={styles.errorCard}>
                        <Text style={styles.errorTitle}>Socket Error</Text>
                        <Text style={styles.errorText}>{error}</Text>
                    </View>
                ) : null}

            </ScrollView>
        </KeyboardAvoidingView>
    );
}

type ThemeColors = (typeof Colors)['light'];

function statusColor(status: string, theme: ThemeColors) {
    if (status === 'connected') return theme.success;
    if (status === 'connecting' || status === 'reconnecting') return theme.warning;
    if (status === 'error') return theme.error;
    return theme.border;
}

function createStyles(theme: ThemeColors) {
    return StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: theme.background,
        },
        content: {
            padding: 16,
            gap: 12,
        },
        title: {
            fontSize: 28,
            fontWeight: '800',
            color: theme.primaryDark,
        },
        subtitle: {
            color: theme.textMuted,
            fontSize: 12,
        },
        card: {
            backgroundColor: theme.card,
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: 14,
            padding: 14,
            gap: 8,
        },
        cardTitle: {
            color: theme.text,
            fontWeight: '700',
            fontSize: 16,
        },
        rowBetween: {
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
        },
        label: {
            color: theme.textMuted,
            fontSize: 13,
        },
        statusBadge: {
            borderRadius: 999,
            paddingHorizontal: 10,
            paddingVertical: 4,
        },
        statusText: {
            color: theme.white,
            fontSize: 11,
            fontWeight: '700',
        },
        meta: {
            color: theme.text,
            fontSize: 13,
        },
        qrWrap: {
            marginTop: 2,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 12,
            backgroundColor: theme.white,
            padding: 12,
            alignSelf: 'center',
        },
        qrPlaceholder: {
            marginTop: 2,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: theme.border,
            backgroundColor: theme.surface,
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 140,
            paddingHorizontal: 16,
        },
        qrPlaceholderText: {
            color: theme.textMuted,
            fontSize: 12,
            fontWeight: '600',
        },
        keypadWrap: {
            marginTop: 2,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: theme.primary,
            backgroundColor: theme.primaryBg,
            paddingVertical: 16,
            paddingHorizontal: 12,
            alignItems: 'center',
            gap: 5,
        },
        keypadTitle: {
            color: theme.primaryDark,
            fontSize: 18,
            fontWeight: '800',
            letterSpacing: 1,
        },
        keypadHint: {
            color: theme.textMuted,
            fontSize: 12,
            textAlign: 'center',
        },
        countdownLabel: {
            marginTop: 6,
            color: theme.text,
            fontWeight: '600',
            fontSize: 12,
        },
        countdownValue: {
            color: theme.primaryDark,
            fontWeight: '800',
            fontSize: 28,
        },
        pinBoxesRow: {
            marginTop: 4,
            flexDirection: 'row',
            justifyContent: 'space-between',
            gap: 8,
        },
        pinBox: {
            flex: 1,
            minHeight: 48,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: theme.border,
            backgroundColor: theme.surface,
            alignItems: 'center',
            justifyContent: 'center',
        },
        pinBoxActive: {
            borderColor: theme.primary,
            backgroundColor: theme.primaryBg,
        },
        pinBoxFilled: {
            borderColor: theme.primaryDark,
            backgroundColor: theme.primaryBg,
        },
        pinDigit: {
            color: theme.text,
            fontSize: 22,
            fontWeight: '700',
        },
        hiddenInput: {
            position: 'absolute',
            opacity: 0,
            width: 1,
            height: 1,
        },
        physicalButton: {
            marginTop: 8,
            borderRadius: 999,
            backgroundColor: theme.black,
            paddingVertical: 12,
            paddingHorizontal: 16,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 2,
            borderColor: '#3a3a3a',
        },
        physicalButtonText: {
            color: theme.white,
            fontSize: 12,
            fontWeight: '700',
        },
        switchToKeypadButton: {
            marginTop: 8,
            borderRadius: 10,
            backgroundColor: theme.primary,
            paddingVertical: 10,
            alignItems: 'center',
            justifyContent: 'center',
        },
        switchToKeypadButtonText: {
            color: theme.white,
            fontSize: 13,
            fontWeight: '700',
        },
        openDoorButton: {
            marginTop: 8,
            borderRadius: 10,
            backgroundColor: theme.success,
            paddingVertical: 11,
            alignItems: 'center',
            justifyContent: 'center',
        },
        openDoorButtonDisabled: {
            opacity: 0.5,
        },
        openDoorButtonText: {
            color: theme.white,
            fontSize: 14,
            fontWeight: '800',
        },
        unlockStatusText: {
            marginTop: 8,
            fontSize: 12,
            fontWeight: '600',
        },
        unlockStatusSuccess: {
            color: theme.success,
        },
        unlockStatusError: {
            marginTop: 8,
            color: theme.error,
            fontSize: 12,
            fontWeight: '600',
        },
        errorCard: {
            backgroundColor: theme.secondaryBg,
            borderWidth: 1,
            borderColor: theme.error,
            borderRadius: 14,
            padding: 14,
            gap: 6,
        },
        errorTitle: {
            color: theme.error,
            fontWeight: '800',
            fontSize: 14,
        },
        errorText: {
            color: theme.text,
            fontSize: 13,
        },
        actionsRow: {
            flexDirection: 'row',
            gap: 10,
        },
        primaryButton: {
            flex: 1,
            backgroundColor: theme.primary,
            borderRadius: 10,
            paddingVertical: 12,
            alignItems: 'center',
            justifyContent: 'center',
        },
        primaryButtonText: {
            color: theme.white,
            fontWeight: '700',
            fontSize: 13,
        },
        secondaryButton: {
            flex: 1,
            backgroundColor: theme.secondary,
            borderRadius: 10,
            paddingVertical: 12,
            alignItems: 'center',
            justifyContent: 'center',
        },
        secondaryButtonText: {
            color: theme.white,
            fontWeight: '700',
            fontSize: 13,
        },
        ghostButton: {
            flex: 1,
            backgroundColor: theme.surface,
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: 10,
            paddingVertical: 12,
            alignItems: 'center',
            justifyContent: 'center',
        },
        ghostButtonText: {
            color: theme.text,
            fontWeight: '700',
            fontSize: 13,
        },
    });
}

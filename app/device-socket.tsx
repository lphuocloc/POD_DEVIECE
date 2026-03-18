import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Text } from '@/components/Themed';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { usePodSocket } from '@/hooks/usePodSocket';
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
        connect,
        disconnect,
        requestLatestQr,
        sendPing,
    } = usePodSocket({
        identity,
        autoConnect: true,
    });

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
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
                <Text style={styles.cardTitle}>QR for checkin</Text>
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
            </View>

            {error ? (
                <View style={styles.errorCard}>
                    <Text style={styles.errorTitle}>Socket Error</Text>
                    <Text style={styles.errorText}>{error}</Text>
                </View>
            ) : null}

        </ScrollView>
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

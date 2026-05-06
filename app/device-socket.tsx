import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

import { Text } from "@/components/Themed";
import { useColorScheme } from "@/components/useColorScheme";
import Colors from "@/constants/Colors";
import { usePodSocket } from "@/hooks/usePodSocket";
import { apiClient } from "@/services/apiClient";
import { formatDateTimeVN } from "@/utils/dateTime";

export default function DeviceSocketScreen() {
    const { deviceId, podId, deviceName, podCode } = useLocalSearchParams<{
        deviceId?: string;
        podId?: string;
        deviceName?: string;
        podCode?: string;
    }>();

    const scheme = useColorScheme() ?? "light";
    const theme = Colors[scheme];
    const styles = useMemo(() => createStyles(theme), [theme]);

    const identity = useMemo(() => {
        if (!deviceId || !podId) return null;
        return { device_id: String(deviceId), pod_id: String(podId) };
    }, [deviceId, podId]);

    const { connectionStatus, currentQr, displayMode, checkinSession, sessionRemainingSeconds, switchToQrMode, switchToKeypadMode } = usePodSocket({
        identity,
        autoConnect: true,
    });

    const [keypadCode, setKeypadCode] = useState("");
    const [isOpeningDoor, setIsOpeningDoor] = useState(false);
    const [doorSuccess, setDoorSuccess] = useState(false);

    // Xử lý mở cửa
    const handleOpenDoor = useCallback(
        async (code: string) => {
            if (!identity?.pod_id || isOpeningDoor) return;

            try {
                setIsOpeningDoor(true);
                console.log("Payload:", { pod_id: identity.pod_id, key_token: code });

                const response = await apiClient.post("/doors/open-door", {
                    pod_id: identity.pod_id,
                    key_token: code,
                });
                //@ts-ignore

                console.log("Response thành công:", response?.data);

                setDoorSuccess(true);
                setKeypadCode("");
                setTimeout(() => setDoorSuccess(false), 3000);
            } catch (error: any) {
                console.error("Lỗi Response:", error?.response?.data || error.message);
                const msg = error?.response?.data?.message || "Mã PIN không đúng.";
                Alert.alert("Cửa khóa", msg);
                setKeypadCode("");
            } finally {
                setIsOpeningDoor(false);
            }
        },
        [identity?.pod_id, isOpeningDoor],
    );

    // Bàn phím số
    const onPressNumber = (num: string) => {
        if (keypadCode.length < 6) {
            const newCode = keypadCode + num;
            setKeypadCode(newCode);
            if (newCode.length === 6) {
                handleOpenDoor(newCode);
            }
        }
    };

    const onDelete = () => setKeypadCode(keypadCode.slice(0, -1));
    const dialPad = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContent}>
                {/* Status Header */}
                <View style={styles.header}>
                    <Text style={styles.podName}>{podCode || "POD-UNIT"}</Text>
                    <View style={[styles.statusDot, { backgroundColor: connectionStatus === "connected" ? "#4CAF50" : "#FFC107" }]} />
                </View>

                <View style={styles.mainCard}>
                    {doorSuccess ? (
                        <View style={styles.successView}>
                            <Text style={styles.successText}>CỬA ĐÃ MỞ</Text>
                            <Text style={styles.successSub}>Cửa đã mở, mời bạn vào bên trong và đóng cửa lại sau khi vào nhé!</Text>
                        </View>
                    ) : displayMode === "keypad" ? (
                        <View style={styles.keypadWrapper}>
                            <Text style={styles.modeTitle}>NHẬP MÃ CODE TẠI ĐÂY</Text>

                            {/* Hiển thị mã PIN */}
                            <View style={styles.pinDisplay}>
                                {[...Array(6)].map((_, i) => (
                                    <View key={i} style={[styles.dot, keypadCode.length > i && styles.dotFilled]} />
                                ))}
                            </View>

                            {/* Bàn phím số */}
                            <View style={styles.keypadGrid}>
                                {dialPad.map((num) => (
                                    <Pressable key={num} style={styles.key} onPress={() => onPressNumber(num)}>
                                        <Text style={styles.keyText}>{num}</Text>
                                    </Pressable>
                                ))}

                                {/* Hàng cuối cùng */}
                                <Pressable style={styles.key} onPress={switchToQrMode}>
                                    <Text style={[styles.keyText, { fontSize: 14, color: "#888" }]}>QR</Text>
                                </Pressable>
                                <Pressable style={styles.key} onPress={() => onPressNumber("0")}>
                                    <Text style={styles.keyText}>0</Text>
                                </Pressable>
                                <Pressable style={styles.key} onPress={onDelete}>
                                    <Text style={[styles.keyText, { fontSize: 14, color: "#FF5252" }]}>XÓA</Text>
                                </Pressable>
                            </View>

                            <Text style={styles.timerValue}>
                                Hết hạn sau: {Math.floor(sessionRemainingSeconds / 60)}:{String(sessionRemainingSeconds % 60).padStart(2, "0")}
                            </Text>
                        </View>
                    ) : (
                        <View style={styles.qrWrapper}>
                            <Text style={styles.modeTitle}>QUÉT MÃ QR</Text>
                            <View style={styles.qrContainer}>
                                {currentQr?.qr_token ? <QRCode value={currentQr.qr_token} size={200} /> : <Text>Đang tạo mã...</Text>}
                            </View>
                            <Pressable style={styles.btnSwitch} onPress={() => switchToKeypadMode(300)}>
                                <Text style={styles.btnSwitchText}>NHẬP MÃ PIN</Text>
                            </Pressable>
                        </View>
                    )}
                </View>
            </ScrollView>
        </View>
    );
}

function createStyles(theme: any) {
    return StyleSheet.create({
        container: { flex: 1, backgroundColor: "#000" }, // Nền đen sâu cực kỳ chuyên nghiệp
        scrollContent: { padding: 20, flexGrow: 1, justifyContent: "center" },
        header: {
            flexDirection: "row",
            alignItems: "center",
            alignSelf: "center",
            marginBottom: 30,
            backgroundColor: "#1A1A1A",
            paddingHorizontal: 15,
            paddingVertical: 8,
            borderRadius: 20,
        },
        podName: { color: "#AAA", fontWeight: "600", marginRight: 8, fontSize: 12 },
        statusDot: { width: 6, height: 6, borderRadius: 3 },
        mainCard: { backgroundColor: "#000", borderRadius: 40, padding: 20, minHeight: 550, justifyContent: "center" },
        modeTitle: { color: "#444", letterSpacing: 3, fontWeight: "700", marginBottom: 40, textAlign: "center", fontSize: 14 },

        // PIN Display Dots
        pinDisplay: { flexDirection: "row", justifyContent: "center", gap: 15, marginBottom: 50 },
        dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: "#333" },
        dotFilled: { backgroundColor: "#00E676", borderColor: "#00E676", shadowColor: "#00E676", shadowOpacity: 0.5, shadowRadius: 5 },

        // Keypad Grid - Cố định 3 cột
        keypadGrid: {
            flexDirection: "row",
            flexWrap: "wrap",
            width: 280, // Cố định chiều rộng để chia cột chuẩn
            alignSelf: "center",
            justifyContent: "space-between",
            gap: 20,
        },
        key: {
            width: 75,
            height: 75,
            borderRadius: 40,
            backgroundColor: "#111",
            justifyContent: "center",
            alignItems: "center",
            borderWidth: 1,
            borderColor: "#222",
        },
        keyText: { color: "#FFF", fontSize: 26, fontWeight: "400" },

        // Success State
        successView: { alignItems: "center" },
        successCircle: {
            width: 100,
            height: 100,
            borderRadius: 50,
            backgroundColor: "#00E67615",
            justifyContent: "center",
            alignItems: "center",
            marginBottom: 20,
        },
        successIcon: { fontSize: 40 },
        successText: { color: "#00E676", fontSize: 28, fontWeight: "bold", letterSpacing: 2 },
        successSub: { color: "#666", marginTop: 10, fontSize: 16 },

        // QR State
        qrWrapper: { alignItems: "center" },
        qrContainer: { padding: 20, backgroundColor: "#FFF", borderRadius: 30, marginBottom: 40 },
        btnSwitch: { paddingVertical: 15, paddingHorizontal: 30, borderRadius: 30, backgroundColor: "#111", borderWidth: 1, borderColor: "#333" },
        btnSwitchText: { color: "#666", fontWeight: "700", letterSpacing: 1 },

        timerValue: { color: "#333", marginTop: 40, textAlign: "center", fontSize: 12, fontWeight: "600" },
        footerInfo: { color: "#222", textAlign: "center", marginTop: 20, fontSize: 10 },
        keypadWrapper: { width: "100%" },
    });
}

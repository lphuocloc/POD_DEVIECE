import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, StyleSheet, View } from "react-native";

import { Text } from "@/components/Themed";
import { useColorScheme } from "@/components/useColorScheme";
import Colors from "@/constants/Colors";
import { apiClient } from "@/services/apiClient";
type PodClusterImage = {
    id: string;

    image_url: string;
};

type PodClusterLocation = {
    id: string;

    name: string;

    type: string;

    description: string | null;
};

type PodCluster = {
    id: string;

    name: string;

    description: string;

    base_price_modifier: number;

    slot_duration_minutes: number;

    location?: PodClusterLocation;

    images: PodClusterImage[];
};

type PodClustersResponse = {
    success: boolean;

    count: number;

    data: PodCluster[];
};

export default function PodClustersScreen() {
    const router = useRouter();
    const scheme = useColorScheme() ?? "light";
    const theme = Colors[scheme];
    const styles = useMemo(() => createStyles(theme), [theme]);

    const [clusters, setClusters] = useState<PodCluster[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchClusters = useCallback(async (refresh = false) => {
        if (refresh) setIsRefreshing(true);
        else setIsLoading(true);
        setError(null);

        try {
            const response = await apiClient.get<PodClustersResponse>("/pod-clusters");
            setClusters(response.data ?? []);
        } catch (fetchError) {
            setError("Không thể tải danh sách cụm Pod. Vui lòng kiểm tra kết nối.");
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchClusters();
    }, [fetchClusters]);

    if (isLoading) {
        return (
            <View style={styles.centerState}>
                <ActivityIndicator size="large" color={theme.primary} />
                <Text style={styles.stateText}>Đang tải danh sách cụm Pod...</Text>
            </View>
        );
    }

    if (error) {
        return (
            <View style={styles.centerState}>
                <Text style={styles.errorTitle}>Lỗi kết nối</Text>
                <Text style={styles.stateText}>{error}</Text>
                <Pressable style={styles.retryButton} onPress={() => fetchClusters()}>
                    <Text style={styles.retryText}>Thử lại</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <FlatList
                data={clusters}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.listContent}
                refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={() => fetchClusters(true)} tintColor={theme.primary} />}
                ListHeaderComponent={
                    <View style={styles.headerWrap}>
                        <Text style={styles.headerTitle}>Hệ Thống Cụm Pod</Text>
                    </View>
                }
                ListEmptyComponent={
                    <View style={styles.centerState}>
                        <Text style={styles.stateText}>Hiện chưa có cụm Pod nào khả dụng.</Text>
                    </View>
                }
                renderItem={({ item }) => {
                    const imageUrl = item.images?.[0]?.image_url;

                    return (
                        <Pressable
                            style={styles.card}
                            onPress={() =>
                                router.push({
                                    pathname: "/pod-clusters/[clusterId]",
                                    params: { clusterId: item.id, clusterName: item.name },
                                })
                            }
                        >
                            {imageUrl ? (
                                <Image source={{ uri: imageUrl }} style={styles.coverImage} />
                            ) : (
                                <View style={[styles.coverImage, styles.imagePlaceholder]}>
                                    <Text style={{ color: "#999" }}>Không có ảnh</Text>
                                </View>
                            )}

                            <View style={styles.cardInfo}>
                                <Text style={styles.clusterName}>{item.name}</Text>
                                <Text style={styles.clusterDescription} numberOfLines={2}>
                                    {item.description || "Chưa có mô tả cho cụm Pod này."}
                                </Text>

                                <View style={styles.badgeRow}>
                                    <View style={styles.badge}>
                                        <Text style={styles.badgeText}> {item.location?.name ?? "Chưa xác định"}</Text>
                                    </View>
                                </View>

                                <View style={styles.divider} />

                                <View style={styles.metaRowContainer}>
                                    <View style={styles.metaCol}>
                                        <Text style={styles.metaLabel}>Thời lượng</Text>
                                        <Text style={styles.metaValue}>{item.slot_duration_minutes} phút</Text>
                                    </View>
                                    <View style={styles.metaCol}>
                                        <Text style={styles.metaLabel}>Hệ số giá</Text>
                                        <Text style={[styles.metaValue, { color: theme.primaryDark }]}>
                                            {item.base_price_modifier > 0 ? `${item.base_price_modifier}` : `${item.base_price_modifier}x`}
                                        </Text>
                                    </View>
                                </View>

                                <View style={styles.ctaButton}>
                                    <Text style={styles.ctaText}>Xem danh sách thiết bị</Text>
                                </View>
                            </View>
                        </Pressable>
                    );
                }}
            />
        </View>
    );
}

function createStyles(theme: any) {
    return StyleSheet.create({
        container: { flex: 1, backgroundColor: theme.background },
        listContent: { padding: 16, paddingBottom: 40 },
        headerWrap: { marginBottom: 20 },
        headerTitle: { fontSize: 24, fontWeight: "900", color: theme.primaryDark },
        headerSubTitle: { marginTop: 4, color: theme.textMuted, fontSize: 13 },

        card: {
            backgroundColor: theme.card,
            borderRadius: 24,
            marginBottom: 16,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: theme.border,
        },
        coverImage: { width: "100%", height: 180 },
        imagePlaceholder: { backgroundColor: "#F0F0F0", justifyContent: "center", alignItems: "center" },
        cardInfo: { padding: 16 },
        clusterName: { fontSize: 20, fontWeight: "800", color: theme.text, marginBottom: 4 },
        clusterDescription: { color: theme.textMuted, fontSize: 14, lineHeight: 20, marginBottom: 12 },

        badgeRow: { flexDirection: "row", marginBottom: 12 },
        badge: { backgroundColor: "#F0F2F5", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
        badgeText: { fontSize: 12, color: "#555", fontWeight: "600" },

        divider: { height: 1, backgroundColor: "#F0F0F0", marginVertical: 12 },

        metaRowContainer: { flexDirection: "row", justifyContent: "space-between", marginBottom: 16 },
        metaCol: { flex: 1 },
        metaLabel: { fontSize: 11, color: theme.textMuted, textTransform: "uppercase", marginBottom: 4, letterSpacing: 0.5 },
        metaValue: { fontSize: 14, color: theme.text, fontWeight: "700" },

        ctaButton: {
            backgroundColor: theme.primary,
            borderRadius: 14,
            paddingVertical: 12,
            alignItems: "center",
            shadowColor: theme.primary,
            shadowOpacity: 0.3,
            shadowRadius: 5,
        },
        ctaText: { color: "#FFF", fontSize: 14, fontWeight: "800" },

        centerState: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24, gap: 12 },
        stateText: { color: theme.textMuted, textAlign: "center", fontSize: 15 },
        errorTitle: { color: theme.error, fontWeight: "800", fontSize: 18 },
        retryButton: { backgroundColor: theme.primary, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24, marginTop: 10 },
        retryText: { color: "#FFF", fontWeight: "700" },
    });
}

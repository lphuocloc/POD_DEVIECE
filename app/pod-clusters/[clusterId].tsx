import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Pressable,
    RefreshControl,
    StyleSheet,
    View,
} from 'react-native';

import { Text } from '@/components/Themed';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { apiClient } from '@/services/apiClient';

type PodSummary = {
    id: string;
    code: string;
    name: string;
};

type PodDevice = {
    id: string;
    pod_id: string;
    device_name: string;
    device_id: string;
    is_online: boolean;
    last_ping: string | null;
    pod?: PodSummary;
};

type ByClusterData = {
    cluster_id: string;
    cluster_name: string;
    total_pods: number;
    total_devices: number;
    devices: PodDevice[];
};

type ByClusterResponse = {
    success: boolean;
    count: number;
    data: ByClusterData;
};

const GRID_COLUMNS = 4;

function suffixOrder(value: string) {
    const upper = value.toUpperCase();
    if (upper === 'L') return 0;
    if (upper === 'U') return 1;
    return 2;
}

function comparePodCode(aCode?: string, bCode?: string) {
    const a = (aCode ?? '').trim();
    const b = (bCode ?? '').trim();

    const codeRegex = /^([A-Za-z]+)(\d+)([A-Za-z]*)$/;
    const aMatch = a.match(codeRegex);
    const bMatch = b.match(codeRegex);

    if (!aMatch || !bMatch) {
        return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    }

    const [, aPrefix, aNumber, aSuffix] = aMatch;
    const [, bPrefix, bNumber, bSuffix] = bMatch;

    const prefixCompare = aPrefix.localeCompare(bPrefix, undefined, { sensitivity: 'base' });
    if (prefixCompare !== 0) {
        return prefixCompare;
    }

    const suffixCompare = suffixOrder(aSuffix) - suffixOrder(bSuffix);
    if (suffixCompare !== 0) {
        return suffixCompare;
    }

    return Number(aNumber) - Number(bNumber);
}

export default function PodClusterDevicesScreen() {
    const router = useRouter();
    const { clusterId, clusterName } = useLocalSearchParams<{
        clusterId?: string;
        clusterName?: string;
    }>();

    const scheme = useColorScheme() ?? 'light';
    const theme = Colors[scheme];
    const styles = useMemo(() => createStyles(theme), [theme]);

    const [clusterData, setClusterData] = useState<ByClusterData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchDevices = useCallback(async (refresh = false) => {
        if (!clusterId) {
            setIsLoading(false);
            setError('Missing clusterId');
            return;
        }

        if (refresh) {
            setIsRefreshing(true);
        } else {
            setIsLoading(true);
        }

        setError(null);

        try {
            const response = await apiClient.get<ByClusterResponse>(
                `/pod-devices/by-cluster/${encodeURIComponent(clusterId)}`
            );
            setClusterData(response.data);
        } catch (fetchError) {
            const message =
                fetchError instanceof Error ? fetchError.message : 'Failed to fetch cluster devices';
            setError(message);
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [clusterId]);

    useEffect(() => {
        fetchDevices();
    }, [fetchDevices]);

    const devices = useMemo(() => {
        const raw = clusterData?.devices ?? [];
        return [...raw].sort((a, b) => comparePodCode(a.pod?.code, b.pod?.code));
    }, [clusterData?.devices]);

    if (isLoading) {
        return (
            <View style={styles.centerState}>
                <ActivityIndicator size="large" color={theme.primary} />
                <Text style={styles.stateText}>Loading cluster devices...</Text>
            </View>
        );
    }

    if (error) {
        return (
            <View style={styles.centerState}>
                <Text style={styles.errorTitle}>Cannot load cluster devices</Text>
                <Text style={styles.stateText}>{error}</Text>
                <View style={styles.errorActions}>
                    <Pressable style={styles.retryButton} onPress={() => fetchDevices()}>
                        <Text style={styles.retryText}>Retry</Text>
                    </Pressable>
                    <Pressable style={styles.backButton} onPress={() => router.back()}>
                        <Text style={styles.backText}>Back</Text>
                    </Pressable>
                </View>
            </View>
        );
    }

    return (
        <FlatList
            data={devices}
            keyExtractor={(item) => item.id}
            numColumns={GRID_COLUMNS}
            contentContainerStyle={styles.listContent}
            columnWrapperStyle={styles.rowWrap}
            refreshControl={
                <RefreshControl
                    refreshing={isRefreshing}
                    onRefresh={() => fetchDevices(true)}
                    tintColor={theme.primary}
                />
            }
            ListHeaderComponent={
                <View style={styles.headerWrap}>
                    <Text style={styles.headerTitle}>{clusterData?.cluster_name ?? clusterName ?? 'Cluster'}</Text>
                    <Text style={styles.headerSubTitle}>
                        Total pods: {clusterData?.total_pods ?? 0} | Total devices: {clusterData?.total_devices ?? 0}
                    </Text>
                </View>
            }
            renderItem={({ item }) => {
                return (
                    <Pressable
                        style={styles.deviceTile}
                        onPress={() =>
                            router.push({
                                pathname: '/device-socket',
                                params: {
                                    deviceId: item.device_id,
                                    podId: item.pod_id,
                                    deviceName: item.device_name,
                                    podCode: item.pod?.code ?? '',
                                },
                            })
                        }>
                        <View style={styles.tileHead}>
                            <Text style={styles.podCode}>{item.pod?.code ?? 'N/A'}</Text>
                            <View
                                style={[
                                    styles.statusDot,
                                    { backgroundColor: item.is_online ? theme.success : theme.error },
                                ]}
                            />
                        </View>
                        <Text style={styles.deviceName} numberOfLines={2}>
                            {item.device_name}
                        </Text>
                        <Text style={styles.deviceId} numberOfLines={1}>
                            {item.device_id}
                        </Text>
                    </Pressable>
                );
            }}
            ListEmptyComponent={
                <View style={styles.centerState}>
                    <Text style={styles.stateText}>No devices found in this cluster.</Text>
                </View>
            }
        />
    );
}

type ThemeColors = (typeof Colors)['light'];

function createStyles(theme: ThemeColors) {
    return StyleSheet.create({
        listContent: {
            padding: 12,
            gap: 10,
            backgroundColor: theme.background,
        },
        headerWrap: {
            marginBottom: 6,
            paddingHorizontal: 2,
            gap: 3,
        },
        headerTitle: {
            fontSize: 22,
            fontWeight: '800',
            color: theme.primaryDark,
        },
        headerSubTitle: {
            fontSize: 12,
            color: theme.textMuted,
        },
        rowWrap: {
            justifyContent: 'space-between',
            marginBottom: 8,
            gap: 8,
        },
        deviceTile: {
            flex: 1,
            minHeight: 112,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: theme.border,
            backgroundColor: theme.card,
            padding: 8,
            gap: 6,
        },
        tileHead: {
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
        },
        podCode: {
            color: theme.primaryDark,
            fontSize: 13,
            fontWeight: '800',
        },
        statusDot: {
            width: 9,
            height: 9,
            borderRadius: 999,
        },
        deviceName: {
            color: theme.text,
            fontSize: 12,
            fontWeight: '600',
            lineHeight: 16,
        },
        deviceId: {
            color: theme.textMuted,
            fontSize: 10,
        },
        centerState: {
            flex: 1,
            justifyContent: 'center',
            alignItems: 'center',
            padding: 24,
            backgroundColor: theme.background,
            gap: 10,
        },
        stateText: {
            color: theme.textMuted,
            textAlign: 'center',
        },
        errorTitle: {
            color: theme.error,
            fontWeight: '700',
            fontSize: 16,
        },
        errorActions: {
            flexDirection: 'row',
            gap: 8,
            marginTop: 6,
        },
        retryButton: {
            backgroundColor: theme.primary,
            borderRadius: 10,
            paddingVertical: 10,
            paddingHorizontal: 16,
        },
        retryText: {
            color: theme.white,
            fontWeight: '700',
            fontSize: 13,
        },
        backButton: {
            backgroundColor: theme.surface,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: theme.border,
            paddingVertical: 10,
            paddingHorizontal: 16,
        },
        backText: {
            color: theme.text,
            fontWeight: '700',
            fontSize: 13,
        },
    });
}

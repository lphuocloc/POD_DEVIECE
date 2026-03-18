import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Image,
    Pressable,
    RefreshControl,
    StyleSheet,
    View,
} from 'react-native';

import { Text } from '@/components/Themed';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { apiClient } from '@/services/apiClient';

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
    const scheme = useColorScheme() ?? 'light';
    const theme = Colors[scheme];
    const styles = useMemo(() => createStyles(theme), [theme]);

    const [clusters, setClusters] = useState<PodCluster[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fetchClusters = useCallback(async (refresh = false) => {
        if (refresh) {
            setIsRefreshing(true);
        } else {
            setIsLoading(true);
        }

        setError(null);

        try {
            const response = await apiClient.get<PodClustersResponse>('/pod-clusters');
            setClusters(response.data ?? []);
        } catch (fetchError) {
            const message = fetchError instanceof Error ? fetchError.message : 'Failed to fetch pod clusters';
            setError(message);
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
                <Text style={styles.stateText}>Loading pod clusters...</Text>
            </View>
        );
    }

    if (error) {
        return (
            <View style={styles.centerState}>
                <Text style={styles.errorTitle}>Cannot load pod clusters</Text>
                <Text style={styles.stateText}>{error}</Text>
                <Pressable style={styles.retryButton} onPress={() => fetchClusters()}>
                    <Text style={styles.retryText}>Retry</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <FlatList
            data={clusters}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
                <RefreshControl
                    refreshing={isRefreshing}
                    onRefresh={() => fetchClusters(true)}
                    tintColor={theme.primary}
                />
            }
            ListHeaderComponent={
                <View style={styles.headerWrap}>
                    <Text style={styles.headerTitle}>Pod Clusters</Text>
                    <Text style={styles.headerSubTitle}>Tap a cluster to view all devices</Text>
                </View>
            }
            ListEmptyComponent={
                <View style={styles.centerState}>
                    <Text style={styles.stateText}>No pod clusters found.</Text>
                </View>
            }
            renderItem={({ item }) => {
                const imageUrl = item.images?.[0]?.image_url;

                return (
                    <Pressable
                        style={styles.card}
                        onPress={() =>
                            router.push({
                                pathname: '/pod-clusters/[clusterId]',
                                params: {
                                    clusterId: item.id,
                                    clusterName: item.name,
                                },
                            })
                        }>
                        {imageUrl ? <Image source={{ uri: imageUrl }} style={styles.coverImage} /> : null}
                        <Text style={styles.clusterName}>{item.name}</Text>
                        <Text style={styles.clusterDescription}>{item.description}</Text>

                        <View style={styles.metaRow}>
                            <Text style={styles.metaLabel}>Location</Text>
                            <Text style={styles.metaValue}>{item.location?.name ?? 'N/A'}</Text>
                        </View>
                        <View style={styles.metaRow}>
                            <Text style={styles.metaLabel}>Slot duration</Text>
                            <Text style={styles.metaValue}>{item.slot_duration_minutes} minutes</Text>
                        </View>
                        <View style={styles.metaRow}>
                            <Text style={styles.metaLabel}>Price modifier</Text>
                            <Text style={styles.metaValue}>{item.base_price_modifier}%</Text>
                        </View>

                        <View style={styles.ctaWrap}>
                            <Text style={styles.ctaText}>Open devices grid</Text>
                        </View>
                    </Pressable>
                );
            }}
        />
    );
}

type ThemeColors = (typeof Colors)['light'];

function createStyles(theme: ThemeColors) {
    return StyleSheet.create({
        listContent: {
            padding: 16,
            gap: 12,
            backgroundColor: theme.background,
        },
        headerWrap: {
            marginBottom: 6,
        },
        headerTitle: {
            fontSize: 28,
            fontWeight: '800',
            color: theme.primaryDark,
        },
        headerSubTitle: {
            marginTop: 4,
            color: theme.textMuted,
            fontSize: 12,
        },
        card: {
            borderWidth: 1,
            borderColor: theme.border,
            borderRadius: 16,
            padding: 12,
            backgroundColor: theme.card,
            gap: 8,
        },
        ctaWrap: {
            marginTop: 4,
            borderRadius: 10,
            backgroundColor: theme.primaryBg,
            borderWidth: 1,
            borderColor: theme.primary,
            paddingVertical: 8,
            paddingHorizontal: 10,
            alignItems: 'center',
        },
        ctaText: {
            color: theme.primaryDark,
            fontSize: 12,
            fontWeight: '700',
        },
        coverImage: {
            width: '100%',
            height: 170,
            borderRadius: 12,
            backgroundColor: theme.surface,
        },
        clusterName: {
            fontSize: 18,
            fontWeight: '800',
            color: theme.text,
        },
        clusterDescription: {
            color: theme.textMuted,
            fontSize: 13,
        },
        metaRow: {
            gap: 2,
        },
        metaLabel: {
            fontSize: 11,
            color: theme.textMuted,
            textTransform: 'uppercase',
            letterSpacing: 0.7,
        },
        metaValue: {
            fontSize: 13,
            color: theme.text,
            fontWeight: '600',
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
        retryButton: {
            marginTop: 4,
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
    });
}

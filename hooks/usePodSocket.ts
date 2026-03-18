import { useCallback, useEffect, useRef, useState } from 'react';

import { HEARTBEAT_INTERVAL_MS } from '@/services/socket/config';
import { socketService } from '@/services/socket/socketService';
import type {
    ConnectionStatus,
    PodQrPayload,
    SocketIdentity,
} from '@/services/socket/types';

type UsePodSocketOptions = {
    identity?: SocketIdentity | null;
    autoConnect?: boolean;
};

export function usePodSocket(options: UsePodSocketOptions = {}) {
    const identity = options.identity ?? null;
    const autoConnect = options.autoConnect ?? true;

    const [connectionStatus, setConnectionStatus] =
        useState<ConnectionStatus>('disconnected');
    const [currentQr, setCurrentQr] = useState<PodQrPayload | null>(null);
    const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const clearPing = useCallback(() => {
        if (pingIntervalRef.current) {
            clearInterval(pingIntervalRef.current);
            pingIntervalRef.current = null;
        }
    }, []);

    const startPing = useCallback(() => {
        if (!identity) {
            return;
        }

        clearPing();

        // Keep backend presence state fresh while connection is alive.
        pingIntervalRef.current = setInterval(() => {
            socketService.sendPing(identity);
        }, HEARTBEAT_INTERVAL_MS);
    }, [clearPing, identity]);

    const connect = useCallback(() => {
        if (!identity) {
            setConnectionStatus('disconnected');
            setError('Please select a device before connecting socket.');
            return;
        }

        setConnectionStatus('connecting');
        setError(null);
        socketService.connect(identity);
    }, [identity]);

    const disconnect = useCallback(() => {
        clearPing();
        socketService.disconnect();
        setConnectionStatus('disconnected');
    }, [clearPing]);

    const requestLatestQr = useCallback(() => {
        if (!identity) {
            setError('Please select a device before requesting QR.');
            return;
        }

        socketService.requestLatestQr(identity.pod_id);
    }, [identity]);

    const sendPing = useCallback(() => {
        if (!identity) {
            setError('Please select a device before sending ping.');
            return;
        }

        socketService.sendPing(identity);
    }, [identity]);

    useEffect(() => {
        const unsubscribe = socketService.subscribe({
            onConnect: () => {
                if (!identity) {
                    return;
                }

                setConnectionStatus('connected');
                setError(null);

                socketService.registerDevice(identity);
                socketService.requestLatestQr(identity.pod_id);
                socketService.sendPing(identity);
                startPing();
            },
            onDisconnect: () => {
                setConnectionStatus('disconnected');
                clearPing();
            },
            onReconnectAttempt: () => {
                if (identity) {
                    setConnectionStatus('reconnecting');
                }
            },
            onDeviceRegistered: () => {
                setLastUpdatedAt(new Date().toISOString());
            },
            onLatestQr: (payload) => {
                if (identity?.pod_id && payload.pod_id && payload.pod_id !== identity.pod_id) {
                    return;
                }

                setCurrentQr(payload);
                setLastUpdatedAt(payload.updated_at ?? new Date().toISOString());
                setError(null);
            },
            onUpdatedQr: (payload) => {
                if (identity?.pod_id && payload.pod_id && payload.pod_id !== identity.pod_id) {
                    return;
                }

                setCurrentQr(payload);
                setLastUpdatedAt(payload.updated_at ?? new Date().toISOString());
                setError(null);
            },
            onSocketError: (payload) => {
                setConnectionStatus('error');
                setError(typeof payload === 'string' ? payload : JSON.stringify(payload));
            },
            onConnectError: (connectError) => {
                setConnectionStatus('error');
                setError(connectError.message);
            },
        });

        if (autoConnect && identity) {
            connect();
        }

        return () => {
            unsubscribe();
            clearPing();
            socketService.disconnect();
        };
    }, [autoConnect, clearPing, connect, identity, startPing]);

    return {
        connectionStatus,
        currentQr,
        lastUpdatedAt,
        error,
        connect,
        disconnect,
        requestLatestQr,
        sendPing,
    };
}

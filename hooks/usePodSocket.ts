import { useCallback, useEffect, useRef, useState } from 'react';

import { HEARTBEAT_INTERVAL_MS } from '@/services/socket/config';
import { socketService } from '@/services/socket/socketService';
import type {
    ConnectionStatus,
    DoorUnlockRequestedPayload,
    PodCheckinConfirmedPayload,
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
    const [displayMode, setDisplayMode] = useState<'qr' | 'keypad'>('qr');
    const [checkinSession, setCheckinSession] = useState<PodCheckinConfirmedPayload | null>(null);
    const [sessionRemainingSeconds, setSessionRemainingSeconds] = useState(0);
    const [doorUnlockStatus, setDoorUnlockStatus] = useState<DoorUnlockRequestedPayload | null>(null);
    const [error, setError] = useState<string | null>(null);

    const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const clearPing = useCallback(() => {
        if (pingIntervalRef.current) {
            clearInterval(pingIntervalRef.current);
            pingIntervalRef.current = null;
        }
    }, []);

    const clearCountdown = useCallback(() => {
        if (countdownIntervalRef.current) {
            clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
        }
    }, []);

    const resetToQrMode = useCallback(() => {
        setDisplayMode('qr');
        setCheckinSession(null);
        setSessionRemainingSeconds(0);
        setDoorUnlockStatus(null);
    }, []);

    const startCheckinCountdown = useCallback(
        (seconds: number) => {
            const safeSeconds = Math.max(0, Math.floor(seconds));
            clearCountdown();
            setSessionRemainingSeconds(safeSeconds);

            if (safeSeconds <= 0) {
                resetToQrMode();
                return;
            }

            setDisplayMode('keypad');

            countdownIntervalRef.current = setInterval(() => {
                setSessionRemainingSeconds((previous) => {
                    if (previous <= 1) {
                        clearCountdown();
                        resetToQrMode();
                        return 0;
                    }

                    return previous - 1;
                });
            }, 1000);
        },
        [clearCountdown, resetToQrMode]
    );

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
        clearCountdown();
        resetToQrMode();
        socketService.disconnect();
        setConnectionStatus('disconnected');
    }, [clearCountdown, clearPing, resetToQrMode]);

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

    const switchToQrMode = useCallback(() => {
        clearCountdown();
        resetToQrMode();
    }, [clearCountdown, resetToQrMode]);

    const switchToKeypadMode = useCallback(
        (seconds = 300) => {
            const safeSeconds = Math.max(1, Math.floor(seconds));

            setCheckinSession((previous) => ({
                pod_id: previous?.pod_id ?? identity?.pod_id ?? '',
                booking_id: previous?.booking_id ?? 'MANUAL_SWITCH',
                customer_name: previous?.customer_name ?? 'Manual switch',
                action: 'SWITCH_TO_KEYPAD',
                session_expires_in: safeSeconds,
            }));

            startCheckinCountdown(safeSeconds);
        },
        [identity?.pod_id, startCheckinCountdown]
    );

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
                clearCountdown();
                resetToQrMode();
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
            onPodCheckinConfirmed: (payload) => {
                if (identity?.pod_id && payload.pod_id && payload.pod_id !== identity.pod_id) {
                    return;
                }

                if (payload.action !== 'SWITCH_TO_KEYPAD') {
                    return;
                }

                setCheckinSession(payload);
                setError(null);
                startCheckinCountdown(payload.session_expires_in);
            },
            onDoorUnlockRequested: (payload) => {
                if (identity?.pod_id && payload.pod_id && payload.pod_id !== identity.pod_id) {
                    return;
                }

                setDoorUnlockStatus(payload);
                setLastUpdatedAt(payload.requested_at || new Date().toISOString());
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
            clearCountdown();
            socketService.disconnect();
        };
    }, [
        autoConnect,
        clearCountdown,
        clearPing,
        connect,
        identity,
        resetToQrMode,
        startCheckinCountdown,
        startPing,
    ]);

    return {
        connectionStatus,
        currentQr,
        lastUpdatedAt,
        displayMode,
        checkinSession,
        sessionRemainingSeconds,
        doorUnlockStatus,
        error,
        connect,
        disconnect,
        requestLatestQr,
        sendPing,
        switchToQrMode,
        switchToKeypadMode,
    };
}

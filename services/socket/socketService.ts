import type { Socket } from 'socket.io-client';
import { io } from 'socket.io-client/dist/socket.io.js';

import { SOCKET_URL } from '@/services/socket/config';
import type {
    PodQrPayload,
    SocketEventHandlers,
    SocketIdentity,
} from '@/services/socket/types';

const socket: Socket = io(SOCKET_URL, {
    autoConnect: false,
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    auth: {},
});

function setAuth(identity: SocketIdentity) {
    socket.auth = identity;
}

function connect(identity: SocketIdentity) {
    setAuth(identity);

    if (!socket.connected && !socket.active) {
        socket.connect();
    }
}

function disconnect() {
    if (socket.connected || socket.active) {
        socket.disconnect();
    }
}

function registerDevice(identity: SocketIdentity) {
    socket.emit('device:register', identity);
}

function requestLatestQr(podId: string) {
    socket.emit('pod_qr_code:request_latest', { pod_id: podId });
}

function sendPing(identity: SocketIdentity) {
    socket.emit('device:ping', {
        ...identity,
        timestamp: new Date().toISOString(),
    });
}

function parseQrPayload(payload: unknown): PodQrPayload {
    const raw = (payload ?? {}) as {
        data?: Record<string, unknown>;
        qr_code?: Record<string, unknown>;
        pod_id?: string;
    } & Record<string, unknown>;

    const rootCandidate = (raw.data ?? raw) as Record<string, unknown>;
    const qrCandidate =
        (rootCandidate.qr_code as Record<string, unknown> | undefined) ??
        (raw.qr_code as Record<string, unknown> | undefined) ??
        rootCandidate;

    const qrToken =
        typeof qrCandidate.qr_token === 'string'
            ? qrCandidate.qr_token
            : typeof qrCandidate.token === 'string'
                ? qrCandidate.token
                : '';

    const expiresAt =
        typeof qrCandidate.expires_at === 'string'
            ? qrCandidate.expires_at
            : '';

    const isActive =
        typeof qrCandidate.is_active === 'boolean'
            ? qrCandidate.is_active
            : false;

    const podId =
        typeof qrCandidate.pod_id === 'string'
            ? qrCandidate.pod_id
            : typeof rootCandidate.pod_id === 'string'
                ? rootCandidate.pod_id
                : typeof raw.pod_id === 'string'
                    ? raw.pod_id
                    : undefined;

    const updatedAt =
        typeof qrCandidate.updated_at === 'string'
            ? qrCandidate.updated_at
            : typeof qrCandidate.updatedAt === 'string'
                ? qrCandidate.updatedAt
                : undefined;

    return {
        qr_token: qrToken,
        expires_at: expiresAt,
        is_active: isActive,
        pod_id: podId,
        updated_at: updatedAt,
    };
}

function subscribe(handlers: SocketEventHandlers) {
    const onConnect = () => handlers.onConnect?.();
    const onDisconnect = (reason: string) => handlers.onDisconnect?.(reason);
    const onReconnectAttempt = () => handlers.onReconnectAttempt?.();
    const onDeviceRegistered = (payload: unknown) => handlers.onDeviceRegistered?.(payload);
    const onLatestQr = (payload: unknown) => handlers.onLatestQr?.(parseQrPayload(payload));
    const onUpdatedQr = (payload: unknown) => handlers.onUpdatedQr?.(parseQrPayload(payload));
    const onSocketError = (payload: unknown) => handlers.onSocketError?.(payload);
    const onConnectError = (error: Error) => handlers.onConnectError?.(error);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', onReconnectAttempt);

    socket.on('device:registered', onDeviceRegistered);
    socket.on('pod_qr_code:latest', onLatestQr);
    socket.on('pod_qr_code:updated', onUpdatedQr);
    socket.on('socket:error', onSocketError);
    socket.on('connect_error', onConnectError);

    return () => {
        socket.off('connect', onConnect);
        socket.off('disconnect', onDisconnect);
        socket.io.off('reconnect_attempt', onReconnectAttempt);

        socket.off('device:registered', onDeviceRegistered);
        socket.off('pod_qr_code:latest', onLatestQr);
        socket.off('pod_qr_code:updated', onUpdatedQr);
        socket.off('socket:error', onSocketError);
        socket.off('connect_error', onConnectError);
    };
}

export const socketService = {
    socket,
    setAuth,
    connect,
    disconnect,
    registerDevice,
    requestLatestQr,
    sendPing,
    subscribe,
};

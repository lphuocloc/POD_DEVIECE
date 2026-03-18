export type ConnectionStatus =
    | 'disconnected'
    | 'connecting'
    | 'connected'
    | 'reconnecting'
    | 'error';

export type SocketIdentity = {
    device_id: string;
    pod_id: string;
};

export type PodQrPayload = {
    qr_token: string;
    expires_at: string;
    is_active: boolean;
    pod_id?: string;
    updated_at?: string;
};

export type SocketEventHandlers = {
    onConnect?: () => void;
    onDisconnect?: (reason: string) => void;
    onReconnectAttempt?: () => void;
    onDeviceRegistered?: (payload: unknown) => void;
    onLatestQr?: (payload: PodQrPayload) => void;
    onUpdatedQr?: (payload: PodQrPayload) => void;
    onSocketError?: (payload: unknown) => void;
    onConnectError?: (error: Error) => void;
};

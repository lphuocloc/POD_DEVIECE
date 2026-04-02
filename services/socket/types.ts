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

export type PodCheckinConfirmedPayload = {
    pod_id: string;
    booking_id: string;
    customer_name: string;
    action: string;
    session_expires_in: number;
};

export type DoorUnlockRequestedPayload = {
    pod_id: string;
    requested_at: string;
    booking_id: string;
    key_type: string;
    type: string;
    message: string;
};

export type SocketEventHandlers = {
    onConnect?: () => void;
    onDisconnect?: (reason: string) => void;
    onReconnectAttempt?: () => void;
    onDeviceRegistered?: (payload: unknown) => void;
    onLatestQr?: (payload: PodQrPayload) => void;
    onUpdatedQr?: (payload: PodQrPayload) => void;
    onPodCheckinConfirmed?: (payload: PodCheckinConfirmedPayload) => void;
    onDoorUnlockRequested?: (payload: DoorUnlockRequestedPayload) => void;
    onSocketError?: (payload: unknown) => void;
    onConnectError?: (error: Error) => void;
};

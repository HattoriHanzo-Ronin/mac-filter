export type SocketEntity = "devices" | "whitelist" | "failed_device_operations";

export interface SocketSession {
    readonly id: string;
    readonly expiresAt: string;
}

export interface SocketNotification {
    readonly entity: SocketEntity;
    readonly version: string;
}

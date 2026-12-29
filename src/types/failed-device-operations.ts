import type { ConnectionType } from "./devices";

export type FailedDeviceOperationType = "CREATE" | "UPDATE" | "DELETE" | "WHITELIST_CREATE" | "WHITELIST_DELETE";

export interface FailedDeviceOperationQuery {
    readonly page?: number;
    readonly pageSize?: number;
    readonly deviceId?: string;
    readonly routerId?: string;
    readonly type?: FailedDeviceOperationType;
}

export interface FailedDeviceOperationResolution {
    readonly operationId: string;
    readonly itemId: string;
}

export interface FailedDeviceOperationItem {
    readonly id: string;
    readonly router_id: string;
    readonly ctype: ConnectionType;
    readonly action: "ADD" | "DEL" | null;
    readonly key: string | null;
    readonly position: number;
    readonly status: "FAILED";
    readonly old_mac?: string;
    readonly new_mac?: string;
}

export interface FailedDeviceOperation {
    readonly id: string;
    readonly device_id: string;
    readonly type: FailedDeviceOperationType;
    readonly status: "FAILED";
    readonly created_at: string;
    readonly items: FailedDeviceOperationItem[];
}

export interface FailedDeviceOperationsPage {
    readonly page: number;
    readonly pageSize: number;
    readonly hasMore: boolean;
    readonly data: FailedDeviceOperation[];
}

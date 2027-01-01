import type { Dispatch, SetStateAction } from "react";
import type { AuthUser } from "./auth";
import type { Device } from "./devices";

/**
 * Shared application state and operations
 */
export default interface AppContextValue {
    readonly isAuthenticated: boolean;
    readonly setIsAuthenticated: Dispatch<SetStateAction<boolean>>;
    readonly user: AuthUser | null;
    readonly setUser: Dispatch<SetStateAction<AuthUser | null>>;
    readonly isLoading: boolean;
    readonly setLoadingState: (isLoading: boolean) => void;
    readonly loadingStartedAt: number | null;
    readonly lastDevice: Device | null;
    readonly setLastDevice: Dispatch<SetStateAction<Device | null>>;
    readonly devices: Device[];
    readonly setDevices: Dispatch<SetStateAction<Device[]>>;
}

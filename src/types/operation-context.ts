import type { AxiosInstance } from "axios";
import type ApiClient from "../utils/api-utils";
import type AuthManager from "../utils/auth-utils";
import type LoadingManager from "../utils/loading-utils";
import type KeyValueStorage from "../utils/storage/storage";
import type { AppContextValue } from "./app-context";
import type { ApiResponse } from "./api-response";
import type { SocketNotification } from "./socket-session";

export type ApiClientDependencies = {
    readonly apiUrl: string;
    readonly storage: KeyValueStorage;
    readonly httpClient: AxiosInstance;
};

export type AuthManagerDependencies = Pick<AppContextValue, "setIsAuthenticated" | "setUser"> & {
    readonly apiClient: ApiClient;
    readonly httpClient: Pick<ApiClientDependencies["httpClient"], "interceptors">;
    readonly storage: KeyValueStorage;
};

export type ApiRequestOptions = { isBackground?: boolean; showError?: boolean; showValidationError?: boolean };

export type ExecuteApiRequest = <T>(
    request: (apiClient: ApiClient) => Promise<ApiResponse<T>>,
    options?: boolean | ApiRequestOptions
) => Promise<ApiResponse<T>>;

/** Shared authentication, loading and API operations */
export interface OperationContextValue {
    readonly addSocketChangeListener: (listener: (notification: SocketNotification) => void) => () => void;
    readonly authUtils: AuthManager;
    readonly loadingUtils: LoadingManager;
    readonly executeApiRequest: ExecuteApiRequest;
}

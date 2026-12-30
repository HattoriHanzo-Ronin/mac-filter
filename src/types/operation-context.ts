import type ApiClient from "../utils/api/api-client";
import type AuthManager from "../utils/auth/auth-manager";
import type LoadingManager from "../ui/loading-manager";
import type { ApiResponse } from "./api-response";
import type { SocketNotification } from "./socket-session";

export type ApiRequestOptions = { isBackground?: boolean; showError?: boolean; showValidationError?: boolean };

export type ExecuteApiRequest = <T>(
    request: (apiClient: ApiClient) => Promise<ApiResponse<T>>,
    options?: boolean | ApiRequestOptions
) => Promise<ApiResponse<T>>;

/**
 * Shared authentication, loading and API operations
 *
 * @author HattoriHanzo-Ronin
 */
export interface OperationContextValue {
    readonly addSocketChangeListener: (listener: (notification: SocketNotification) => void) => () => void;
    readonly authUtils: AuthManager;
    readonly loadingUtils: LoadingManager;
    readonly executeApiRequest: ExecuteApiRequest;
}

import { create, type AxiosInstance } from "axios";
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useState } from "react";
import { AppState } from "react-native";
import API_URL, { API_REQUEST_TIMEOUT_MS } from "../constants/config";
import type { ApiError } from "../types/api-error";
import type { ApiResponse } from "../types/api-response";
import type { ApiRequestOptions, OperationContextValue } from "../types/operation-context";
import type { SocketNotification } from "../types/socket-session";
import type ApiClient from "../utils/api/api-client";
import AxiosApiClient from "../utils/api/impl/axios-api-client";
import type AuthManager from "../utils/auth/auth-manager";
import TokenAuthManager from "../utils/auth/impl/token-auth-manager";
import LoadingManager from "../ui/loading-manager";
import SecureStore from "../utils/storage/impl/secure-store";
import UiUtils from "../utils/ui-utils";
import ApiErrorDialog from "./api-error-dialog";
import { useAppContext } from "./app-context-provider";

const OperationContext = createContext<OperationContextValue | undefined>(undefined);
const SOCKET_SESSION_REFRESH_INTERVAL = 600000;
const SOCKET_RECONNECT_DELAY_MS = 5000;

export function useOperationContext(): OperationContextValue {
    return useContext(OperationContext)!;
}

export default function OperationsProvider(props: PropsWithChildren) {
    const { isAuthenticated, isLoading, setIsAuthenticated, setLoadingState, setUser } = useAppContext();
    const [storage] = useState<SecureStore>(() => new SecureStore());
    const [httpClient] = useState<AxiosInstance>(() => create({ timeout: API_REQUEST_TIMEOUT_MS }));
    const [apiClient] = useState<ApiClient>(() => new AxiosApiClient({ apiUrl: API_URL, storage, httpClient }));
    const [authUtils] = useState<AuthManager>(() => new TokenAuthManager({ setIsAuthenticated, setUser, apiClient, storage, httpClient }));
    const [loadingUtils] = useState<LoadingManager>(() => new LoadingManager(setLoadingState));
    const [apiError, setApiError] = useState<ApiError | null>(null);
    const addSocketChangeListener = useCallback(
        (listener: (notification: SocketNotification) => void): (() => void) => apiClient.addSocketChangeListener(listener),
        [apiClient]
    );
    const executeApiRequest = useCallback(async function executeApiRequest<T>(
        request: (apiClient: ApiClient) => Promise<ApiResponse<T>>,
        options: boolean | ApiRequestOptions = {}
    ): Promise<ApiResponse<T>> {
        const { isBackground = false, showError = !isBackground, showValidationError = true } = typeof options === "boolean" ? { isBackground: options } : options;
        const executeRequest = async (): Promise<ApiResponse<T>> => {
            const revision = authUtils.getRevision();
            let result = await request(apiClient);
            if (!result.success && result.error.code === "INVALID_TOKEN") {
                const restored = await authUtils.restoreSessionResult({ requestRevision: revision, showError });
                if (!restored.success && restored.error && restored.error.code !== "VALIDATION_FAILED") {
                    return { success: false, error: restored.error };
                }

                if (restored.success) {
                    result = await request(apiClient);
                }
            }

            if (!result.success && showError) {
                const { error } = result;
                if (showValidationError || error.code !== "VALIDATION_FAILED" || !error.details?.some(({ field }) => field)) {
                    UiUtils.showApiError(error);
                }
            }

            return result;
        };
        return isBackground ? executeRequest() : loadingUtils.run(executeRequest);
    }, [apiClient, authUtils, loadingUtils]);
    const contextValue: OperationContextValue = { addSocketChangeListener, authUtils, loadingUtils, executeApiRequest };

    useEffect(() => {
        const removeListener = UiUtils.addApiErrorListener(setApiError);
        const subscription = AppState.addEventListener("change", (state) => {
            if (state !== "active") {
                setApiError(null);
            }
        });
        return () => {
            removeListener();
            subscription.remove();
        };
    }, []);

    useEffect(() => {
        if (!isAuthenticated) {
            return undefined;
        }

        let refreshInterval: ReturnType<typeof setInterval> | undefined;
        let reconnectTimeout: ReturnType<typeof setTimeout> | undefined;

        function scheduleReconnect(): void {
            if (refreshInterval !== undefined && reconnectTimeout === undefined) {
                reconnectTimeout = setTimeout(() => {
                    reconnectTimeout = undefined;
                    void refreshSocketSession();
                }, SOCKET_RECONNECT_DELAY_MS);
            }
        }

        async function refreshSocketSession(): Promise<void> {
            const result = await executeApiRequest((client) => {
                if (refreshInterval === undefined) {
                    return Promise.resolve({ success: true, data: undefined });
                }

                return client.refreshSocketSession();
            }, true);
            if (!result.success && (result.error.code === "NETWORK_ERROR" || result.error.code === "INVALID_API_RESPONSE")) {
                scheduleReconnect();
            }
        }

        function stopSocketSession(): void {
            clearInterval(refreshInterval);
            clearTimeout(reconnectTimeout);
            refreshInterval = undefined;
            reconnectTimeout = undefined;
            apiClient.suspendSocketSession();
        }

        function startSocketSession(): void {
            if (refreshInterval !== undefined) {
                return;
            }

            refreshInterval = setInterval(() => void refreshSocketSession(), SOCKET_SESSION_REFRESH_INTERVAL);
            void refreshSocketSession();
        }

        const removeReconnectListener = apiClient.addSocketReconnectListener(scheduleReconnect);
        const subscription = AppState.addEventListener("change", (state) => {
            if (state === "active") {
                startSocketSession();
                return;
            }

            stopSocketSession();
        });
        if (AppState.currentState === "active") {
            startSocketSession();
        }

        return () => {
            removeReconnectListener();
            subscription.remove();
            stopSocketSession();
        };
    }, [apiClient, executeApiRequest, isAuthenticated]);

    return (
        <OperationContext.Provider value={contextValue}>
            {props.children}
            {apiError && !isLoading && <ApiErrorDialog error={apiError} onClose={() => setApiError(null)} />}
        </OperationContext.Provider>
    );
}

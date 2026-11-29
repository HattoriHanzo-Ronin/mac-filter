import axios from "axios";
import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useState } from "react";
import { AppState } from "react-native";
import API_URL from "../constants/config";
import type { ApiResponse } from "../types/api-response";
import type { OperationContextValue } from "../types/operation-context";
import type { SocketNotification } from "../types/socket-session";
import ApiClient from "../utils/api-utils";
import AuthManager from "../utils/auth-utils";
import LoadingManager from "../utils/loading-utils";
import SecureStore from "../utils/storage/impl/secure-store";
import UiUtils from "../utils/ui-utils";
import { useAppContext } from "./app-context-provider";

const OperationContext = createContext<OperationContextValue | undefined>(undefined);
const SOCKET_SESSION_REFRESH_INTERVAL = 600000;

export default function OperationsProvider(props: PropsWithChildren) {
    const { isAuthenticated, setIsAuthenticated, setLoadingState, setUser } = useAppContext();
    const [storage] = useState<SecureStore>(() => new SecureStore());
    const [apiClient] = useState<ApiClient>(() => new ApiClient(API_URL, storage, axios));
    const [authUtils] = useState<AuthManager>(() => new AuthManager(setIsAuthenticated, setUser, apiClient, storage, axios));
    const [loadingUtils] = useState<LoadingManager>(() => new LoadingManager(setLoadingState));
    const addSocketChangeListener = useCallback(
        (listener: (notification: SocketNotification) => void): (() => void) => apiClient.addSocketChangeListener(listener),
        [apiClient]
    );
    const executeApiRequest = useCallback(async function executeApiRequest<T>(
        request: (apiClient: ApiClient) => Promise<ApiResponse<T>>,
        isBackground = false
    ): Promise<ApiResponse<T>> {
        const executeRequest = async (): Promise<ApiResponse<T>> => {
            const { revision } = authUtils;
            let result = await request(apiClient);
            if (!result.success && result.error.code === "INVALID_TOKEN") {
                const restored = await authUtils.restoreSessionResult(revision);
                if (!restored.success && restored.error?.code === "NETWORK_ERROR") {
                    return { success: false, error: restored.error };
                }

                if (restored.success) {
                    result = await request(apiClient);
                }
            }

            if (!result.success && !isBackground) {
                UiUtils.showApiError(result.error);
            }

            return result;
        };
        return isBackground ? executeRequest() : loadingUtils.run(executeRequest);
    }, [apiClient, authUtils, loadingUtils]);
    const refreshSocketSession = useCallback((): void => {
        void executeApiRequest((apiClient) => apiClient.refreshSocketSession(), true);
    }, [executeApiRequest]);
    const contextValue: OperationContextValue = { addSocketChangeListener, authUtils, loadingUtils, executeApiRequest };

    useEffect(() => {
        let refreshInterval: ReturnType<typeof setInterval> | null = null;
        const stopSocketSession = (): void => {
            if (refreshInterval) {
                clearInterval(refreshInterval);
                refreshInterval = null;
            }

            apiClient.suspendSocketSession();
        };
        const startSocketSession = (): void => {
            if (!isAuthenticated || refreshInterval) {
                return;
            }

            refreshSocketSession();
            refreshInterval = setInterval(refreshSocketSession, SOCKET_SESSION_REFRESH_INTERVAL);
        };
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
            subscription.remove();
            stopSocketSession();
        };
    }, [apiClient, isAuthenticated, refreshSocketSession]);

    useEffect(() => {
        return apiClient.addSocketReconnectListener(() => {
            if (isAuthenticated && AppState.currentState === "active") {
                refreshSocketSession();
            }
        });
    }, [apiClient, isAuthenticated, refreshSocketSession]);

    return <OperationContext.Provider value={contextValue}>{props.children}</OperationContext.Provider>;
}

export function useOperationContext(): OperationContextValue {
    const context = useContext(OperationContext);
    if (!context) {
        throw new Error("useOperationContext requires its provider");
    }

    return context;
}

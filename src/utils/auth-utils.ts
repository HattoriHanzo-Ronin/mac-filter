import type { ApiResponse } from "../types/api-response";
import type { LoginRequest, LoginResponse, RefreshTokenRequest } from "../types/auth";
import axios from "axios";
import type { AuthManagerDependencies } from "../types/operation-context";
import UiUtils from "./ui-utils";
import type { ApiValidationErrorDetail } from "../types/api-error";
import STORAGE_KEYS from "../constants/storage";

type AuthSessionState = { interceptorId: number | null; generation: number };

/**
 * Authentication manager
 *
 * @author HattoriHanzo-Ronin
 */
export default class AuthManager {
    private static readonly AUTH_SESSIONS = new WeakMap<AuthManagerDependencies["httpClient"]["interceptors"]["request"], AuthSessionState>();
    private readonly dependencies: AuthManagerDependencies;
    private readonly session: AuthSessionState;

    constructor(
        setIsAuthenticated: AuthManagerDependencies["setIsAuthenticated"],
        setUser: AuthManagerDependencies["setUser"],
        apiClient: AuthManagerDependencies["apiClient"],
        storage: AuthManagerDependencies["storage"],
        httpClient: AuthManagerDependencies["httpClient"] = axios
    ) {
        this.dependencies = { setIsAuthenticated, setUser, apiClient, storage, httpClient };
        const { interceptors: { request: requestInterceptor } } = httpClient;
        this.session = AuthManager.AUTH_SESSIONS.get(requestInterceptor) ?? { interceptorId: null, generation: 0 };
        AuthManager.AUTH_SESSIONS.set(requestInterceptor, this.session);
    }

    /**
     * Authenticates a user with credentials
     *
     * @param credentials Login credentials
     * @returns Validation error details or nothing
     */
    async login(credentials: LoginRequest): Promise<ApiValidationErrorDetail[] | undefined> {
        const { apiClient } = this.dependencies;
        const result = await this.authenticate(() => apiClient.login(credentials));
        if (!result.success) {
            const { code, details } = result.error;
            if (code === "VALIDATION_FAILED" && details) {
                return details;
            }
        }

        return undefined;
    }

    /**
     * Restores the current authentication session
     *
     * @returns Whether the session was restored
     */
    async restoreSession(): Promise<boolean> {
        const { apiClient, storage } = this.dependencies;
        const refreshToken = await storage.get<RefreshTokenRequest>(STORAGE_KEYS.REFRESH_TOKEN);
        if (!refreshToken) {
            this.clearSession();
            return false;
        }

        const { success } = await this.authenticate(() => apiClient.refreshToken(refreshToken));
        return success;
    }

    /**
     * Closes the current authentication session
     */
    async logout(): Promise<void> {
        const { apiClient, storage } = this.dependencies;
        const refreshToken = await storage.get<RefreshTokenRequest>(STORAGE_KEYS.REFRESH_TOKEN);
        if (!refreshToken) {
            this.clearSession();
            return;
        }

        await apiClient.closeSocketSession();
        const result = await apiClient.logout(refreshToken);
        if (result.success) {
            await this.clearStoredTokens();
            this.clearSession();
            return;
        }

        if (result.error.code === "INVALID_TOKEN") {
            if (await this.restoreSession()) {
                await this.logout();
            }

            return;
        }

        UiUtils.showMessage(result.error.message);
    }

    /**
     * Authenticates using an API request
     *
     * @param request Authentication request
     * @returns Authentication response
     */
    private async authenticate(
        request: () => Promise<ApiResponse<LoginResponse>>
    ): Promise<ApiResponse<LoginResponse>> {
        const generation = this.session.generation;
        const result = await request();
        if (generation !== this.session.generation) {
            return { success: false, error: { code: "SESSION_INVALIDATED", message: "" } };
        }

        if (result.success) {
            const { setUser, setIsAuthenticated, storage, httpClient: { interceptors: { request: requestInterceptor } } } = this.dependencies;
            const { user, refreshToken, accessToken } = result.data;
            const { ACCESS_TOKEN, REFRESH_TOKEN } = STORAGE_KEYS;
            await Promise.all([
                storage.set(ACCESS_TOKEN, accessToken),
                storage.set<RefreshTokenRequest>(REFRESH_TOKEN, { refreshToken })
            ]);
            if (this.session.interceptorId !== null) {
                requestInterceptor.eject(this.session.interceptorId);
            }

            this.session.interceptorId = requestInterceptor.use((config) => {
                const { headers } = config;
                headers.Authorization = `Bearer ${accessToken}`;
                return config;
            });
            setUser(user);
            setIsAuthenticated(true);
            return result;
        }

        const { code, message } = result.error;
        if (code === "INVALID_TOKEN") {
            await this.clearStoredTokens();
            this.clearSession();
        }

        if (code !== "VALIDATION_FAILED") {
            UiUtils.showMessage(message);
        }

        return result;
    }

    private async clearStoredTokens(): Promise<void> {
        const { storage } = this.dependencies;
        const { ACCESS_TOKEN, REFRESH_TOKEN } = STORAGE_KEYS;
        await Promise.all([storage.delete(ACCESS_TOKEN), storage.delete(REFRESH_TOKEN)]);
    }

    private clearSession(): void {
        const { apiClient, setUser, setIsAuthenticated, httpClient: { interceptors: { request: requestInterceptor } } } = this.dependencies;
        this.session.generation++;
        apiClient.clearSocketSession();
        if (this.session.interceptorId !== null) {
            requestInterceptor.eject(this.session.interceptorId);
            this.session.interceptorId = null;
        }

        setUser(null);
        setIsAuthenticated(false);
    }
}

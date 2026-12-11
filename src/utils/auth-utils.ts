import type { ApiResponse } from "../types/api-response";
import type { LoginRequest, LoginResponse, LoginResult, RefreshTokenRequest, RestoreSessionOptions, SessionRestoreResult } from "../types/auth";
import axios from "axios";
import type { AuthManagerDependencies } from "../types/operation-context";
import UiUtils from "./ui-utils";
import type { ApiError, ApiValidationErrorDetail } from "../types/api-error";
import STORAGE_KEYS from "../constants/storage";

type AuthSessionState = { interceptorId: number | null; generation: number; revision: number; tokenUpdates: Promise<void> };

/**
 * Authentication manager
 *
 * @author HattoriHanzo-Ronin
 */
export default class AuthManager {
    private static readonly STORAGE_ERROR = Object.freeze({ code: "AUTH_STORAGE_ERROR", message: "No se pudo acceder a la sesión guardada" } as const);
    private static readonly INVALIDATED_SESSION = Object.freeze({ code: "SESSION_INVALIDATED", message: "" } as const);
    private static readonly AUTH_SESSIONS = new WeakMap<AuthManagerDependencies["httpClient"]["interceptors"]["request"], AuthSessionState>();
    private readonly dependencies: AuthManagerDependencies;
    private readonly session: AuthSessionState;
    private restoreSessionRequest: Promise<SessionRestoreResult> | null = null;

    constructor(
        setIsAuthenticated: AuthManagerDependencies["setIsAuthenticated"],
        setUser: AuthManagerDependencies["setUser"],
        apiClient: AuthManagerDependencies["apiClient"],
        storage: AuthManagerDependencies["storage"],
        httpClient: AuthManagerDependencies["httpClient"] = axios
    ) {
        this.dependencies = { setIsAuthenticated, setUser, apiClient, storage, httpClient };
        const { interceptors: { request: requestInterceptor } } = httpClient;
        this.session = AuthManager.AUTH_SESSIONS.get(requestInterceptor) ?? { interceptorId: null, generation: 0, revision: 0, tokenUpdates: Promise.resolve() };
        AuthManager.AUTH_SESSIONS.set(requestInterceptor, this.session);
    }

    /**
     * Authenticates a user with credentials
     *
     * @param credentials Login credentials
     * @returns Validation error details or nothing
     */
    async login(credentials: LoginRequest): Promise<ApiValidationErrorDetail[] | undefined> {
        const result = await this.loginResult(credentials);
        return result.success ? undefined : result.details;
    }

    /**
     * Authenticates a user and reports the outcome of the login attempt
     *
     * @param credentials Login credentials
     * @returns Login outcome
     */
    async loginResult(credentials: LoginRequest): Promise<LoginResult> {
        try {
            if (this.restoreSessionRequest) {
                await this.restoreSessionRequest;
            }

            const { apiClient } = this.dependencies;
            const result = await this.authenticate(() => apiClient.login(credentials));
            if (result.success) {
                return { success: true };
            }

            const { code, details } = result.error;
            return code === "VALIDATION_FAILED" && details ? { success: false, details } : { success: false };
        } catch (error) {
            UiUtils.showApiError(this.reportStorageError(error));
            return { success: false };
        }
    }

    /**
     * Restores the current authentication session
     *
     * @returns Whether the session was restored
     */
    async restoreSession(): Promise<boolean> {
        const { success } = await this.restoreSessionResult();
        return success;
    }

    /**
     * Restores the session and preserves a refresh error
     *
     * @param options.requestRevision Session revision used by the failed request
     * @param options.showError Whether to display a refresh failure
     * @returns Session restoration result
     */
    async restoreSessionResult(options: number | RestoreSessionOptions = {}): Promise<SessionRestoreResult> {
        const { requestRevision = this.revision, showError = true } = typeof options === "number" ? { requestRevision: options } : options;
        if (requestRevision !== this.revision) {
            return { success: this.session.interceptorId !== null };
        }

        if (!this.restoreSessionRequest) {
            this.restoreSessionRequest = this.restoreCurrentSession(requestRevision).catch((error: unknown) => {
                return { success: false, error: this.reportStorageError(error) } as const;
            }).finally(() => {
                this.restoreSessionRequest = null;
            });
        }

        const result = await this.restoreSessionRequest;
        if (showError && !result.success && result.error && result.error.code !== "VALIDATION_FAILED") {
            UiUtils.showApiError(result.error);
        }

        return result;
    }

    /**
     * Closes the current authentication session
     */
    async logout(): Promise<void> {
        try {
            await this.logoutSession(true);
        } catch (error) {
            UiUtils.showApiError(this.reportStorageError(error));
        }
    }

    get revision(): number {
        return this.session.revision;
    }

    private async logoutSession(canRetry: boolean): Promise<void> {
        const { apiClient, storage } = this.dependencies;
        const refreshToken = await storage.get<RefreshTokenRequest>(STORAGE_KEYS.REFRESH_TOKEN);
        if (!refreshToken) {
            this.clearSession();
            await this.clearStoredTokens();
            return;
        }

        await apiClient.closeSocketSession();
        const result = await apiClient.logout(refreshToken);
        if (result.success) {
            this.clearSession();
            await this.clearStoredTokens();
            return;
        }

        if (result.error.code === "INVALID_TOKEN") {
            if (canRetry && await this.restoreSession()) {
                await this.logoutSession(false);
            }

            return;
        }

        UiUtils.showApiError(result.error);
    }

    private async restoreCurrentSession(requestRevision: number): Promise<SessionRestoreResult> {
        const { apiClient, storage } = this.dependencies;
        const refreshToken = await storage.get<RefreshTokenRequest>(STORAGE_KEYS.REFRESH_TOKEN);
        if (requestRevision !== this.revision) {
            return { success: this.session.interceptorId !== null };
        }

        if (!refreshToken) {
            this.clearSession();
            return { success: false };
        }

        const result = await this.authenticate(() => apiClient.refreshToken(refreshToken), false);
        return result.success ? { success: true } : result;
    }

    /**
     * Authenticates using an API request
     *
     * @param request Authentication request
     * @param showError Whether to display an authentication failure
     * @returns Authentication response
     */
    private async authenticate(
        request: () => Promise<ApiResponse<LoginResponse>>,
        showError = true
    ): Promise<ApiResponse<LoginResponse>> {
        const generation = this.session.generation;
        const result = await request();
        if (generation !== this.session.generation) {
            return { success: false, error: { ...AuthManager.INVALIDATED_SESSION } };
        }

        if (result.success) {
            const { setUser, setIsAuthenticated, storage, httpClient: { interceptors: { request: requestInterceptor } } } = this.dependencies;
            const { user, refreshToken, accessToken } = result.data;
            const { ACCESS_TOKEN, REFRESH_TOKEN } = STORAGE_KEYS;
            await this.updateStoredTokens(() => {
                if (generation !== this.session.generation) {
                    return [];
                }

                return [storage.set(ACCESS_TOKEN, accessToken), storage.set<RefreshTokenRequest>(REFRESH_TOKEN, { refreshToken })];
            });
            if (generation !== this.session.generation) {
                return { success: false, error: { ...AuthManager.INVALIDATED_SESSION } };
            }

            if (this.session.interceptorId !== null) {
                requestInterceptor.eject(this.session.interceptorId);
            }

            this.session.interceptorId = requestInterceptor.use((config) => {
                const { headers } = config;
                headers.Authorization = `Bearer ${accessToken}`;
                return config;
            });
            this.session.revision++;
            setUser(user);
            setIsAuthenticated(true);
            return result;
        }

        const { error } = result;
        const { code } = error;
        if (code === "INVALID_TOKEN") {
            this.clearSession();
            await this.clearStoredTokens();
            return result;
        }

        if (showError && code !== "VALIDATION_FAILED") {
            UiUtils.showApiError(error);
        }

        return result;
    }

    private async clearStoredTokens(): Promise<void> {
        const { storage } = this.dependencies;
        const { ACCESS_TOKEN, REFRESH_TOKEN } = STORAGE_KEYS;
        await this.updateStoredTokens(() => [storage.delete(ACCESS_TOKEN), storage.delete(REFRESH_TOKEN)]);
    }

    private updateStoredTokens(update: () => Promise<void>[]): Promise<void> {
        const pending = this.session.tokenUpdates.then(async () => {
            const results = await Promise.allSettled(update());
            const rejected = results.find(result => result.status === "rejected");
            if (rejected) {
                throw rejected.reason;
            }
        });
        this.session.tokenUpdates = pending.catch(() => undefined);
        return pending;
    }

    private reportStorageError(error: unknown): ApiError {
        console.error("Authentication storage operation failed", { errorType: error instanceof Error ? error.name : typeof error });
        return { ...AuthManager.STORAGE_ERROR };
    }

    private clearSession(): void {
        const { apiClient, setUser, setIsAuthenticated, httpClient: { interceptors: { request: requestInterceptor } } } = this.dependencies;
        this.session.generation++;
        this.session.revision++;
        apiClient.clearSocketSession();
        if (this.session.interceptorId !== null) {
            requestInterceptor.eject(this.session.interceptorId);
            this.session.interceptorId = null;
        }

        setUser(null);
        setIsAuthenticated(false);
    }
}

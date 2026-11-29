import type { LoginRequest, LoginResponse, LogoutRequest, RefreshTokenRequest, RefreshTokenResponse } from "../types/auth";
import axios, { AxiosError, isAxiosError } from "axios";
import type { ApiError } from "../types/api-error";
import type { ApiResponse } from "../types/api-response";
import type { ApiClientDependencies } from "../types/operation-context";
import type {
    CreateDeviceRequest,
    CreateDeviceResponse,
    DeleteDeviceResponse,
    GetAllowedDevicesResponse,
    GetDevicesResponse,
    GetNotAllowedDevicesResponse,
    UpdateDeviceRequest,
    UpdateDeviceResponse
} from "../types/devices";
import type {
    CreateWhitelistRequest,
    CreateWhitelistResponse,
    DeleteWhitelistRequest,
    DeleteWhitelistResponse
} from "../types/whitelist";
import type { UpdatePasswordRequest, UpdateUsernameRequest, UpdateUsernameResponse } from "../types/users";
import type { RouterCpanelNavigationAction, RouterCpanelSession, RouterCpanelTheme } from "../types/router-cpanel";
import STORAGE_KEYS from "../constants/storage";
import type { SocketNotification, SocketSession } from "../types/socket-session";

/**
 * API client
 *
 * @author HattoriHanzo-Ronin
 */
export default class ApiClient {
    private static readonly AUTH_REQUEST_TIMEOUT_MS = 10000;
    private static readonly CONNECTION_ERROR = Object.freeze({ code: "NETWORK_ERROR", message: "No se pudo conectar con el servidor" } as const);
    private static readonly CONNECTION_ERROR_CODES = new Set([
        "ERR_NETWORK", "ECONNREFUSED", "ECONNABORTED", "ETIMEDOUT", "ENOTFOUND", "ECONNRESET", "EAI_AGAIN", "ENETUNREACH", "EHOSTUNREACH"
    ]);
    private static readonly CONNECTION_ERROR_STATUSES = new Set([502, 503, 504]);

    private devicesVersion = "0";
    private whitelistVersion = "0";
    private readonly dependencies: ApiClientDependencies;
    private socket: WebSocket | null = null;
    private socketSession: SocketSession | null = null;
    private socketConnection: Promise<void> | null = null;
    private readonly socketChangeListeners = new Set<(notification: SocketNotification) => void>();
    private readonly socketReconnectListeners = new Set<() => void>();
    private socketSessionRequest: Promise<ApiResponse<void>> | null = null;
    private isSocketSessionSuspended = true;
    private socketGeneration = 0;

    constructor(
        apiUrl: ApiClientDependencies["apiUrl"],
        storage: ApiClientDependencies["storage"],
        httpClient: ApiClientDependencies["httpClient"] = axios
    ) {
        this.dependencies = { apiUrl: apiUrl.replace(/\/+$/, ""), storage, httpClient };
    }

    /** Creates or renews the socket session */
    async refreshSocketSession(): Promise<ApiResponse<void>> {
        this.isSocketSessionSuspended = false;
        if (this.socketSessionRequest) {
            return this.socketSessionRequest;
        }

        this.socketSessionRequest = this.executeSocketSessionRefresh().finally(() => {
            this.socketSessionRequest = null;
        });
        return this.socketSessionRequest;
    }

    /** Suspends the socket session */
    suspendSocketSession(): void {
        this.isSocketSessionSuspended = true;
        this.socketGeneration++;
        this.closeSocket();
    }

    /** Closes the current socket session */
    async closeSocketSession(): Promise<void> {
        const { socketSession } = this;
        this.suspendSocketSession();
        this.socketSession = null;
        this.clearVersions();
        if (!socketSession) {
            return;
        }

        const { id } = socketSession;
        await this.executeRequest(async () => {
            await this.dependencies.httpClient.delete(this.buildUrl(`socket-sessions/${id}`));
        });
    }

    /** Clears the local socket state */
    clearSocketSession(): void {
        this.suspendSocketSession();
        this.socketSession = null;
        this.clearVersions();
    }

    /** Adds a socket change listener */
    addSocketChangeListener(listener: (notification: SocketNotification) => void): () => void {
        this.socketChangeListeners.add(listener);
        return () => this.socketChangeListeners.delete(listener);
    }

    /** Adds a socket reconnection listener */
    addSocketReconnectListener(listener: () => void): () => void {
        this.socketReconnectListeners.add(listener);
        return () => this.socketReconnectListeners.delete(listener);
    }

    /**
     * Returns the login result
     *
     * @param request Login credentials
     * @returns Login response
     */
    async login(request: LoginRequest): Promise<ApiResponse<LoginResponse>> {
        return this.executeRequest(async () => {
            const { data } = await this.dependencies.httpClient.post<LoginResponse>(this.buildUrl("auth"), request, {
                timeout: ApiClient.AUTH_REQUEST_TIMEOUT_MS
            });
            return data;
        });
    }

    /**
     * Returns refreshed authentication tokens
     *
     * @param request Refresh token
     * @returns Refresh token response
     */
    async refreshToken(request: RefreshTokenRequest): Promise<ApiResponse<RefreshTokenResponse>> {
        return this.executeRequest(async () => {
            const { data } = await this.dependencies.httpClient.post<RefreshTokenResponse>(this.buildUrl("auth/refresh"), request, {
                timeout: ApiClient.AUTH_REQUEST_TIMEOUT_MS
            });
            return data;
        });
    }

    /**
     * Closes the current session
     *
     * @param request Logout token
     */
    async logout(request: LogoutRequest): Promise<ApiResponse<void>> {
        return this.executeRequest(async () => {
            await this.dependencies.httpClient.delete<void>(this.buildUrl("auth"), { data: request });
        });
    }

    /**
     * Updates the current username
     *
     * @param request Username data
     * @returns Updated username
     */
    async updateUsername(request: UpdateUsernameRequest): Promise<ApiResponse<UpdateUsernameResponse>> {
        return this.executeRequest(async () => {
            const { data } = await this.dependencies.httpClient.put<UpdateUsernameResponse>(this.buildUrl("users"), request);
            return data;
        });
    }

    /**
     * Updates the current password
     *
     * @param request Password data
     */
    async updatePassword(request: UpdatePasswordRequest): Promise<ApiResponse<void>> {
        return this.executeRequest(async () => {
            await this.dependencies.httpClient.patch<void>(this.buildUrl("users/password"), request);
        });
    }

    /**
     * Returns all devices
     *
     * @returns Devices
     */
    async getDevices(): Promise<ApiResponse<GetDevicesResponse>> {
        return this.executeRequest(async () => {
            const { data, headers } = await this.dependencies.httpClient.get<GetDevicesResponse>(this.buildUrl("devices"));
            this.devicesVersion = String(headers["data-version"]);
            return data;
        });
    }

    /**
     * Returns allowed devices for a router
     *
     * @param id Router identifier
     * @returns Allowed devices
     */
    async getAllowedDevices(id: string): Promise<ApiResponse<GetAllowedDevicesResponse>> {
        return this.executeRequest(async () => {
            const { data, headers } = await this.dependencies.httpClient.get<GetAllowedDevicesResponse>(this.buildUrl(`devices/allowed/${id}`));
            this.devicesVersion = String(headers["devices-version"]);
            this.whitelistVersion = String(headers["whitelist-version"]);
            return data;
        });
    }

    /**
     * Returns not allowed devices for a router
     *
     * @param id Router identifier
     * @returns Not allowed devices
     */
    async getNotAllowedDevices(id: string): Promise<ApiResponse<GetNotAllowedDevicesResponse>> {
        return this.executeRequest(async () => {
            const { data, headers } = await this.dependencies.httpClient.get<GetNotAllowedDevicesResponse>(this.buildUrl(`devices/notallowed/${id}`));
            this.devicesVersion = String(headers["devices-version"]);
            this.whitelistVersion = String(headers["whitelist-version"]);
            return data;
        });
    }

    /**
     * Creates a device
     *
     * @param request Device data
     * @returns Created device
     */
    async createDevice(request: CreateDeviceRequest): Promise<ApiResponse<CreateDeviceResponse>> {
        return this.executeRequest(async () => {
            const { data } = await this.dependencies.httpClient.post<CreateDeviceResponse>(this.buildUrl("devices"), request);
            this.devicesVersion = String(BigInt(this.devicesVersion) + 1n);
            return data;
        });
    }

    /**
     * Updates a device
     *
     * @param request Device data
     * @returns Updated device
     */
    async updateDevice(request: UpdateDeviceRequest): Promise<ApiResponse<UpdateDeviceResponse>> {
        return this.executeRequest(async () => {
            const { data } = await this.dependencies.httpClient.put<UpdateDeviceResponse>(this.buildUrl("devices"), request);
            this.devicesVersion = String(BigInt(this.devicesVersion) + 1n);
            return data;
        });
    }

    /**
     * Deletes a device
     *
     * @param id Device identifier
     * @returns Deleted device identifier
     */
    async deleteDevice(id: string): Promise<ApiResponse<DeleteDeviceResponse>> {
        return this.executeRequest(async () => {
            const { data } = await this.dependencies.httpClient.delete<DeleteDeviceResponse>(this.buildUrl(`devices/${id}`));
            this.devicesVersion = String(BigInt(this.devicesVersion) + 1n);
            return data;
        });
    }

    /**
     * Creates a router control panel session
     *
     * @param routerId Router identifier
     * @param theme Application theme
     * @returns Router control panel session
     */
    async createRouterCpanelSession(routerId: string, theme: RouterCpanelTheme): Promise<ApiResponse<RouterCpanelSession>> {
        return this.executeRequest(async () => {
            const { data } = await this.dependencies.httpClient.post<RouterCpanelSession>(this.buildUrl(`devices/${routerId}/cpanel`), {
                clientType: "mobile",
                language: "es-ES",
                theme
            });
            return data;
        });
    }

    /**
     * Navigates within a router control panel session
     *
     * @param sessionId Router control panel session identifier
     * @param action Navigation action
     */
    async navigateRouterCpanelSession(
        sessionId: string,
        action: RouterCpanelNavigationAction
    ): Promise<ApiResponse<void>> {
        return this.executeRequest(async () => {
            await this.dependencies.httpClient.post<void>(this.buildUrl(`devices/cpanel/${sessionId}/navigation`), { action });
        });
    }

    /**
     * Closes a router control panel session
     *
     * @param sessionId Router control panel session identifier
     */
    async closeRouterCpanelSession(sessionId: string): Promise<ApiResponse<void>> {
        return this.executeRequest(async () => {
            await this.dependencies.httpClient.delete<void>(this.buildUrl(`devices/cpanel/${sessionId}`));
        });
    }

    /**
     * Creates a whitelist entry
     *
     * @param request Whitelist data
     * @returns Created whitelist entry
     */
    async createWhitelist(request: CreateWhitelistRequest): Promise<ApiResponse<CreateWhitelistResponse>> {
        return this.executeRequest(async () => {
            const { routerId, ...data } = request;
            const response = await this.dependencies.httpClient.post<CreateWhitelistResponse>(this.buildUrl(`whitelist/${routerId}`), data);
            this.whitelistVersion = String(BigInt(this.whitelistVersion) + 1n);
            return response.data;
        });
    }

    /**
     * Deletes a whitelist entry
     *
     * @param request Whitelist data
     * @returns Deleted whitelist entry
     */
    async deleteWhitelist(request: DeleteWhitelistRequest): Promise<ApiResponse<DeleteWhitelistResponse>> {
        return this.executeRequest(async () => {
            const { routerId, ...data } = request;
            const response = await this.dependencies.httpClient.delete<DeleteWhitelistResponse>(this.buildUrl(`whitelist/${routerId}`), {
                data
            });
            this.whitelistVersion = String(BigInt(this.whitelistVersion) + 1n);
            return response.data;
        });
    }

    get DEVICES_VERSION(): string {
        return this.devicesVersion;
    }

    get WHITELIST_VERSION(): string {
        return this.whitelistVersion;
    }

    private buildUrl(entity: string): string {
        return `${this.dependencies.apiUrl}/${entity}`;
    }

    /**
     * Returns a normalized API response
     *
     * @param callback API request
     * @returns Normalized API response
     */
    private async executeRequest<T>(callback: () => Promise<T>): Promise<ApiResponse<T>> {
        try {
            return { success: true, data: await callback() };
        } catch (err) {
            return { success: false, error: this.normalizeRequestError(err) };
        }
    }

    private normalizeRequestError(error: unknown): ApiError {
        if (error instanceof AxiosError || isAxiosError(error)) {
            const { response, code, config } = error;
            const method = config?.method;
            if (response) {
                const { data, status } = response;
                if (status >= 500) {
                    console.error("API request failed", { method, status });
                }

                if (this.isApiError(data)) {
                    return data.code === ApiClient.CONNECTION_ERROR.code ? { ...data, ...ApiClient.CONNECTION_ERROR } : data;
                }

                if (ApiClient.CONNECTION_ERROR_STATUSES.has(status)) {
                    return { ...ApiClient.CONNECTION_ERROR };
                }
            } else if (code !== "ERR_CANCELED") {
                console.warn("API transport failed", { method, code });
                if (code && ApiClient.CONNECTION_ERROR_CODES.has(code)) {
                    return { ...ApiClient.CONNECTION_ERROR };
                }
            }
        } else {
            if (this.isApiError(error)) {
                return error.code === ApiClient.CONNECTION_ERROR.code ? { ...error, ...ApiClient.CONNECTION_ERROR } : error;
            }

            console.error("API operation failed", { errorType: error instanceof Error ? error.name : typeof error });
        }

        return { code: "API_OPERATION_FAILED", message: "No se pudo completar la operación" };
    }

    private isApiError(data: unknown): data is ApiError {
        return typeof data === "object" && data !== null && "code" in data && typeof data.code === "string"
            && "message" in data && typeof data.message === "string";
    }

    private async executeSocketSessionRefresh(): Promise<ApiResponse<void>> {
        const { socketSession } = this;
        const endpoint = socketSession ? `socket-sessions/${socketSession.id}/refresh` : "socket-sessions";
        const session = await this.executeRequest(async () => {
            const { data } = await this.dependencies.httpClient.post<SocketSession>(this.buildUrl(endpoint));
            return data;
        });
        if (!session.success && socketSession && session.error.code === "SOCKET_SESSION_NOT_FOUND") {
            this.socketSession = null;
            this.closeSocket();
            return this.executeSocketSessionRefresh();
        }

        if (!session.success) {
            return { success: false, error: session.error };
        }

        this.socketSession = session.data;
        void this.openSocket().catch((error: unknown) => {
            if (error && !this.isSocketSessionSuspended && this.socketSession) {
                console.warn("WebSocket connection failed");
            }
        });
        return { success: true, data: undefined };
    }

    private async openSocket(): Promise<void> {
        if (this.isSocketSessionSuspended) {
            return;
        }

        const { socketSession, socketGeneration } = this;
        if (!socketSession) {
            throw new Error("Socket session not found");
        }

        if (this.socket?.readyState === WebSocket.OPEN) {
            return;
        }

        if (this.socketConnection) {
            await this.socketConnection;
            return;
        }

        const accessToken = await this.dependencies.storage.get<string>(STORAGE_KEYS.ACCESS_TOKEN);
        if (this.isSocketSessionSuspended || this.socketGeneration !== socketGeneration || this.socketSession !== socketSession) {
            return;
        }

        if (!accessToken) {
            throw new Error("Access token not found");
        }

        const socket = new WebSocket(this.buildSocketUrl(socketSession.id));
        let opened = false;
        this.socket = socket;
        this.socketConnection = new Promise((resolve, reject) => {
            socket.onopen = () => {
                if (this.socket !== socket) {
                    resolve();
                    return;
                }

                opened = true;
                this.socketConnection = null;
                socket.send(JSON.stringify({ accessToken, entities: ["devices", "whitelist"] }));
                resolve();
            };
            socket.onmessage = ({ data }) => {
                if (this.socket === socket) {
                    this.handleSocketMessage(data);
                }
            };
            socket.onerror = () => {
                if (this.socket !== socket) {
                    resolve();
                    return;
                }

                this.socketConnection = null;
                reject(new Error("WebSocket connection error"));
            };
            socket.onclose = () => {
                if (this.socket !== socket) {
                    resolve();
                    return;
                }

                this.socketConnection = null;
                this.socket = null;
                if (!opened) {
                    reject(new Error("WebSocket closed before opening"));
                    return;
                }

                if (!this.isSocketSessionSuspended && this.socketSession) {
                    this.socketReconnectListeners.forEach((listener) => listener());
                }
            };
        });
        await this.socketConnection;
    }

    private handleSocketMessage(data: string): void {
        try {
            const response: unknown = JSON.parse(data);
            if (typeof response !== "object" || response === null) {
                return;
            }

            if ("code" in response) {
                this.socketSession = null;
                this.closeSocket();
                return;
            }

            if (!("entity" in response) || !("version" in response)) {
                return;
            }

            const { entity, version } = response;
            if ((entity !== "devices" && entity !== "whitelist") || typeof version !== "string") {
                return;
            }

            const currentVersion = entity === "devices" ? this.devicesVersion : this.whitelistVersion;
            if (version === currentVersion) {
                return;
            }

            const notification: SocketNotification = { ...response, entity, version };
            this.socketChangeListeners.forEach((listener) => listener(notification));
        } catch {
            return;
        }
    }

    private closeSocket(): void {
        const socket = this.socket;
        this.socket = null;
        this.socketConnection = null;
        socket?.close();
    }

    private buildSocketUrl(id: string): string {
        const url = new URL(this.dependencies.apiUrl);
        const protocol = url.protocol === "https:" ? "wss:" : "ws:";
        return `${protocol}//${url.host}/events/${encodeURIComponent(id)}`;
    }

    private clearVersions(): void {
        this.devicesVersion = "0";
        this.whitelistVersion = "0";
    }
}

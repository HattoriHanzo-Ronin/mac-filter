import type { LoginRequest, LoginResponse, LogoutRequest, RefreshTokenRequest, RefreshTokenResponse } from "../../types/auth";
import type { ApiResponse } from "../../types/api-response";
import type { CreateDeviceRequest, CreateDeviceResponse, DeleteDeviceResponse, GetAllowedDevicesResponse, GetDevicesResponse, GetNotAllowedDevicesResponse, UpdateDeviceRequest, UpdateDeviceResponse } from "../../types/devices";
import type { CreateWhitelistRequest, CreateWhitelistResponse, DeleteWhitelistRequest, DeleteWhitelistResponse } from "../../types/whitelist";
import type { FailedDeviceOperationQuery, FailedDeviceOperationResolution, FailedDeviceOperationsPage } from "../../types/failed-device-operations";
import type { UpdatePasswordRequest, UpdateUsernameRequest, UpdateUsernameResponse } from "../../types/users";
import type { RouterCpanelNavigationAction, RouterCpanelSession, RouterCpanelTheme } from "../../types/router-cpanel";
import type { SocketNotification } from "../../types/socket-session";

/**
 * API operations and remote change subscriptions
 *
 * @author HattoriHanzo-Ronin
 */
export default interface ApiClient {
    /** Creates or renews the socket session */
    refreshSocketSession(): Promise<ApiResponse<void>>;

    /** Suspends the socket session */
    suspendSocketSession(): void;

    /** Closes the current socket session */
    closeSocketSession(): Promise<void>;

    /** Clears the local socket state */
    clearSocketSession(): void;

    /** Adds a socket change listener */
    addSocketChangeListener(listener: (notification: SocketNotification) => void): () => void;

    /** Adds a socket reconnection listener */
    addSocketReconnectListener(listener: () => void): () => void;

    /**
     * Returns the login result
     *
     * @param request Login credentials
     * @returns Login response
     */
    login(request: LoginRequest): Promise<ApiResponse<LoginResponse>>;

    /**
     * Returns refreshed authentication tokens
     *
     * @param request Refresh token
     * @returns Refresh token response
     */
    refreshToken(request: RefreshTokenRequest): Promise<ApiResponse<RefreshTokenResponse>>;

    /**
     * Closes the current session
     *
     * @param request Logout token
     */
    logout(request: LogoutRequest): Promise<ApiResponse<void>>;

    /**
     * Updates the current username
     *
     * @param request Username data
     * @returns Updated username
     */
    updateUsername(request: UpdateUsernameRequest): Promise<ApiResponse<UpdateUsernameResponse>>;

    /**
     * Updates the current password
     *
     * @param request Password data
     */
    updatePassword(request: UpdatePasswordRequest): Promise<ApiResponse<void>>;

    /**
     * Returns all devices
     *
     * @returns Devices
     */
    getDevices(): Promise<ApiResponse<GetDevicesResponse>>;

    /**
     * Returns a page of device operations with unresolved failures
     *
     * @param query.page Page number
     * @param query.pageSize Number of operations per page
     * @param query.deviceId Device identifier filter
     * @param query.routerId Router identifier filter
     * @param query.type Operation type filter
     * @returns Failed device operations page
     */
    getFailedDeviceOperations(query: FailedDeviceOperationQuery): Promise<ApiResponse<FailedDeviceOperationsPage>>;

    /**
     * Confirms that a failed device action was resolved manually
     *
     * @param params.operationId Failed operation identifier
     * @param params.itemId Failed action identifier
     */
    resolveFailedDeviceOperationItem(params: FailedDeviceOperationResolution): Promise<ApiResponse<void>>;

    /**
     * Returns allowed devices for a router
     *
     * @param id Router identifier
     * @returns Allowed devices
     */
    getAllowedDevices(id: string): Promise<ApiResponse<GetAllowedDevicesResponse>>;

    /**
     * Returns not allowed devices for a router
     *
     * @param id Router identifier
     * @returns Not allowed devices
     */
    getNotAllowedDevices(id: string): Promise<ApiResponse<GetNotAllowedDevicesResponse>>;

    /**
     * Creates a device
     *
     * @param request Device data
     * @returns Created device
     */
    createDevice(request: CreateDeviceRequest): Promise<ApiResponse<CreateDeviceResponse>>;

    /**
     * Updates a device
     *
     * @param request Device data
     * @returns Updated device
     */
    updateDevice(request: UpdateDeviceRequest): Promise<ApiResponse<UpdateDeviceResponse>>;

    /**
     * Deletes a device
     *
     * @param id Device identifier
     * @returns Deleted device identifier
     */
    deleteDevice(id: string): Promise<ApiResponse<DeleteDeviceResponse>>;

    /**
     * Creates a router control panel session
     *
     * @param routerId Router identifier
     * @param theme Application theme
     * @returns Router control panel session
     */
    createRouterCpanelSession(routerId: string, theme: RouterCpanelTheme): Promise<ApiResponse<RouterCpanelSession>>;

    /**
     * Navigates within a router control panel session
     *
     * @param sessionId Router control panel session identifier
     * @param action Navigation action
     */
    navigateRouterCpanelSession(sessionId: string, action: RouterCpanelNavigationAction): Promise<ApiResponse<void>>;

    /**
     * Closes a router control panel session
     *
     * @param sessionId Router control panel session identifier
     */
    closeRouterCpanelSession(sessionId: string): Promise<ApiResponse<void>>;

    /**
     * Creates a whitelist entry
     *
     * @param request Whitelist data
     * @returns Created whitelist entry
     */
    createWhitelist(request: CreateWhitelistRequest): Promise<ApiResponse<CreateWhitelistResponse>>;

    /**
     * Deletes a whitelist entry
     *
     * @param request Whitelist data
     * @returns Deleted whitelist entry
     */
    deleteWhitelist(request: DeleteWhitelistRequest): Promise<ApiResponse<DeleteWhitelistResponse>>;

    /**
     * Returns the loaded device version
     */
    getDevicesVersion(): string;

    /**
     * Returns the loaded whitelist version
     */
    getWhitelistVersion(): string;
}

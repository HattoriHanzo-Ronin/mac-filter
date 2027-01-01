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
    /**
     * Creates or renews the socket session
     * @returns {Promise<ApiResponse<void>>} Socket session refresh result
     */
    refreshSocketSession(): Promise<ApiResponse<void>>;

    /**
     * Suspends the socket session
     */
    suspendSocketSession(): void;

    /**
     * Closes the current socket session
     */
    closeSocketSession(): Promise<void>;

    /**
     * Clears the local socket state
     */
    clearSocketSession(): void;

    /**
     * Adds a socket change listener
     *
     * @param {(notification: SocketNotification) => void} listener Callback receiving resource change notifications
     * @returns {() => void} Function that removes the listener
     */
    addSocketChangeListener(listener: (notification: SocketNotification) => void): () => void;

    /**
     * Adds a socket reconnection listener
     *
     * @param {() => void} listener Callback invoked when the socket needs reconnection
     * @returns {() => void} Function that removes the listener
     */
    addSocketReconnectListener(listener: () => void): () => void;

    /**
     * Returns the login result
     *
     * @param {LoginRequest} request Login credentials
     * @returns {Promise<ApiResponse<LoginResponse>>} Login response or API error
     */
    login(request: LoginRequest): Promise<ApiResponse<LoginResponse>>;

    /**
     * Returns refreshed authentication tokens
     *
     * @param {RefreshTokenRequest} request Refresh token
     * @returns {Promise<ApiResponse<RefreshTokenResponse>>} Refresh token response or API error
     */
    refreshToken(request: RefreshTokenRequest): Promise<ApiResponse<RefreshTokenResponse>>;

    /**
     * Closes the current session
     *
     * @param {LogoutRequest} request Logout token
     * @returns {Promise<ApiResponse<void>>} Logout result
     */
    logout(request: LogoutRequest): Promise<ApiResponse<void>>;

    /**
     * Updates the current username
     *
     * @param {UpdateUsernameRequest} request Username data
     * @returns {Promise<ApiResponse<UpdateUsernameResponse>>} Updated username or API error
     */
    updateUsername(request: UpdateUsernameRequest): Promise<ApiResponse<UpdateUsernameResponse>>;

    /**
     * Updates the current password
     *
     * @param {UpdatePasswordRequest} request Password data
     * @returns {Promise<ApiResponse<void>>} Password update result
     */
    updatePassword(request: UpdatePasswordRequest): Promise<ApiResponse<void>>;

    /**
     * Returns all devices
     *
     * @returns {Promise<ApiResponse<GetDevicesResponse>>} Devices or API error
     */
    getDevices(): Promise<ApiResponse<GetDevicesResponse>>;

    /**
     * Returns a page of device operations with unresolved failures
     *
     * @param {number | undefined} query.page Page number
     * @param {number | undefined} query.pageSize Number of operations per page
     * @param {string | undefined} query.deviceId Device identifier filter
     * @param {string | undefined} query.routerId Router identifier filter
     * @param {FailedDeviceOperationQuery["type"]} query.type Operation type filter
     * @returns {Promise<ApiResponse<FailedDeviceOperationsPage>>} Failed device operations page or API error
     */
    getFailedDeviceOperations(query: FailedDeviceOperationQuery): Promise<ApiResponse<FailedDeviceOperationsPage>>;

    /**
     * Confirms that a failed device action was resolved manually
     *
     * @param {string} params.operationId Failed operation identifier
     * @param {string} params.itemId Failed action identifier
     * @returns {Promise<ApiResponse<void>>} Manual resolution result
     */
    resolveFailedDeviceOperationItem(params: FailedDeviceOperationResolution): Promise<ApiResponse<void>>;

    /**
     * Returns allowed devices for a router
     *
     * @param {string} id Router identifier
     * @returns {Promise<ApiResponse<GetAllowedDevicesResponse>>} Allowed devices or API error
     */
    getAllowedDevices(id: string): Promise<ApiResponse<GetAllowedDevicesResponse>>;

    /**
     * Returns not allowed devices for a router
     *
     * @param {string} id Router identifier
     * @returns {Promise<ApiResponse<GetNotAllowedDevicesResponse>>} Not allowed devices or API error
     */
    getNotAllowedDevices(id: string): Promise<ApiResponse<GetNotAllowedDevicesResponse>>;

    /**
     * Creates a device
     *
     * @param {CreateDeviceRequest} request Device data
     * @returns {Promise<ApiResponse<CreateDeviceResponse>>} Created device or API error
     */
    createDevice(request: CreateDeviceRequest): Promise<ApiResponse<CreateDeviceResponse>>;

    /**
     * Updates a device
     *
     * @param {UpdateDeviceRequest} request Device data
     * @returns {Promise<ApiResponse<UpdateDeviceResponse>>} Updated device or API error
     */
    updateDevice(request: UpdateDeviceRequest): Promise<ApiResponse<UpdateDeviceResponse>>;

    /**
     * Deletes a device
     *
     * @param {string} id Device identifier
     * @returns {Promise<ApiResponse<DeleteDeviceResponse>>} Deleted device identifier or API error
     */
    deleteDevice(id: string): Promise<ApiResponse<DeleteDeviceResponse>>;

    /**
     * Creates a router control panel session
     *
     * @param {string} routerId Router identifier
     * @param {RouterCpanelTheme} theme Application theme
     * @returns {Promise<ApiResponse<RouterCpanelSession>>} Router control panel session or API error
     */
    createRouterCpanelSession(routerId: string, theme: RouterCpanelTheme): Promise<ApiResponse<RouterCpanelSession>>;

    /**
     * Navigates within a router control panel session
     *
     * @param {string} sessionId Router control panel session identifier
     * @param {RouterCpanelNavigationAction} action Navigation action
     * @returns {Promise<ApiResponse<void>>} Navigation result
     */
    navigateRouterCpanelSession(sessionId: string, action: RouterCpanelNavigationAction): Promise<ApiResponse<void>>;

    /**
     * Closes a router control panel session
     *
     * @param {string} sessionId Router control panel session identifier
     * @returns {Promise<ApiResponse<void>>} Session closure result
     */
    closeRouterCpanelSession(sessionId: string): Promise<ApiResponse<void>>;

    /**
     * Creates a whitelist entry
     *
     * @param {CreateWhitelistRequest} request Whitelist data
     * @returns {Promise<ApiResponse<CreateWhitelistResponse>>} Created whitelist entry or API error
     */
    createWhitelist(request: CreateWhitelistRequest): Promise<ApiResponse<CreateWhitelistResponse>>;

    /**
     * Deletes a whitelist entry
     *
     * @param {DeleteWhitelistRequest} request Whitelist data
     * @returns {Promise<ApiResponse<DeleteWhitelistResponse>>} Deleted whitelist entry or API error
     */
    deleteWhitelist(request: DeleteWhitelistRequest): Promise<ApiResponse<DeleteWhitelistResponse>>;

    /**
     * Returns the loaded device version
     *
     * @returns {string} Loaded device version
     */
    getDevicesVersion(): string;

    /**
     * Returns the loaded whitelist version
     *
     * @returns {string} Loaded whitelist version
     */
    getWhitelistVersion(): string;
}

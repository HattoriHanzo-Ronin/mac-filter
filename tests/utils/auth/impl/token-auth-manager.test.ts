import { waitFor } from "@testing-library/react-native";
import { AppState } from "react-native";
import axios, { InternalAxiosRequestConfig } from "axios";
import { ApiValidationErrorDetail } from "../../../../src/types/api-error";
import { AuthUser, LoginRequest, LoginResponse, RefreshTokenRequest } from "../../../../src/types/auth";
import AxiosApiClient from "../../../../src/utils/api/impl/axios-api-client";
import TokenAuthManager from "../../../../src/utils/auth/impl/token-auth-manager";
import SecureStoreUtils from "../../../../src/utils/storage/impl/secure-store";
import UiUtils from "../../../../src/utils/ui-utils";

const CREDENTIALS: LoginRequest = { username: "ronin", password: "secret" };
const ApiUtils = new AxiosApiClient({ apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "https://api.test", storage: {
    get: jest.fn(),
    set: jest.fn(),
    delete: jest.fn()
}, httpClient: axios });
const USER: AuthUser = { id: "1", username: "ronin", roles: ["ADMIN"] };
const LOGIN_RESPONSE: LoginResponse = {
    user: USER,
    accessToken: "access-token",
    refreshToken: "refresh-token"
};
const STORED_REFRESH_TOKEN: RefreshTokenRequest = { refreshToken: "stored-refresh-token" };
const VALIDATION_DETAILS: ApiValidationErrorDetail[] = [{ field: "username", message: "El usuario es obligatorio" }];

describe("TokenAuthManager", () => {
    const setIsAuthenticated = jest.fn();
    const setUser = jest.fn();
    let authUtils: TokenAuthManager;
    let secureStoreUtils: SecureStoreUtils;
    const showError = jest.fn();
    let removeErrorListener: () => void;

    const initialAppState = AppState.currentState;

    beforeEach(() => {
        jest.clearAllMocks();
        AppState.currentState = "active";
        secureStoreUtils = new SecureStoreUtils();
        authUtils = new TokenAuthManager({ setIsAuthenticated, setUser, apiClient: ApiUtils, storage: secureStoreUtils, httpClient: axios });
        jest.spyOn(axios.interceptors.request, "use").mockReturnValue(1);
        jest.spyOn(secureStoreUtils, "set").mockResolvedValue();
        jest.spyOn(secureStoreUtils, "get").mockResolvedValue(null);
        jest.spyOn(secureStoreUtils, "delete").mockResolvedValue();
        removeErrorListener = UiUtils.addApiErrorListener(showError);
    });

    afterEach(() => {
        removeErrorListener();
        AppState.currentState = initialAppState;
        jest.restoreAllMocks();
    });

    it("stores the refresh token and authenticates the user after a successful login", async () => {
        jest.spyOn(ApiUtils, "login").mockResolvedValue({ success: true, data: LOGIN_RESPONSE });
        await expect(authUtils.loginResult(CREDENTIALS)).resolves.toEqual({ success: true });
        expect(secureStoreUtils.set).toHaveBeenCalledWith("refreshToken", { refreshToken: "refresh-token" });
        expect(setUser).toHaveBeenCalledWith(USER);
        expect(setIsAuthenticated).toHaveBeenCalledWith(true);
    });

    it("keeps the session and displays the error after an incorrect login", async () => {
        jest.spyOn(ApiUtils, "login").mockResolvedValue({
            success: false,
            error: { code: "INVALID_CREDENTIALS", message: "Credenciales incorrectas" }
        });
        await expect(authUtils.loginResult(CREDENTIALS)).resolves.toEqual({ success: false });
        expect(setUser).not.toHaveBeenCalled();
        expect(setIsAuthenticated).not.toHaveBeenCalled();
        expect(showError).toHaveBeenCalledWith({ code: "INVALID_CREDENTIALS", message: "Credenciales incorrectas" });
    });

    it("returns validation details without displaying a message", async () => {
        jest.spyOn(ApiUtils, "login").mockResolvedValue({
            success: false,
            error: { code: "VALIDATION_FAILED", message: "Validación fallida", details: VALIDATION_DETAILS }
        });
        expect(await authUtils.login(CREDENTIALS)).toEqual(VALIDATION_DETAILS);
        expect(showError).not.toHaveBeenCalled();
    });

    it("replaces the refresh token and updates the user after a successful refresh", async () => {
        jest.spyOn(secureStoreUtils, "get").mockResolvedValue(STORED_REFRESH_TOKEN);
        jest.spyOn(ApiUtils, "refreshToken").mockResolvedValue({ success: true, data: LOGIN_RESPONSE });
        await expect(authUtils.restoreSession()).resolves.toBe(true);
        expect(ApiUtils.refreshToken).toHaveBeenCalledWith(STORED_REFRESH_TOKEN);
        expect(secureStoreUtils.set).toHaveBeenCalledWith("refreshToken", { refreshToken: "refresh-token" });
        expect(setUser).toHaveBeenCalledWith(USER);
        expect(setIsAuthenticated).toHaveBeenCalledWith(true);
    });

    it("clears the session when there is no refresh token", async () => {
        const refreshSpy = jest.spyOn(ApiUtils, "refreshToken");
        await expect(authUtils.restoreSession()).resolves.toBe(false);
        expect(refreshSpy).not.toHaveBeenCalled();
        expect(setUser).toHaveBeenCalledWith(null);
        expect(setIsAuthenticated).toHaveBeenCalledWith(false);
    });

    it("deletes the refresh token and clears the session when it is invalid", async () => {
        jest.spyOn(secureStoreUtils, "get").mockResolvedValue(STORED_REFRESH_TOKEN);
        jest.spyOn(ApiUtils, "refreshToken").mockResolvedValue({
            success: false,
            error: { code: "INVALID_TOKEN", message: "Token inválido" }
        });
        await expect(authUtils.restoreSession()).resolves.toBe(false);
        expect(secureStoreUtils.delete).toHaveBeenCalledWith("refreshToken");
        expect(setUser).toHaveBeenCalledWith(null);
        expect(setIsAuthenticated).toHaveBeenCalledWith(false);
        expect(showError).not.toHaveBeenCalled();
    });

    it("keeps the refresh token after a network error", async () => {
        jest.spyOn(secureStoreUtils, "get").mockResolvedValue(STORED_REFRESH_TOKEN);
        jest.spyOn(ApiUtils, "refreshToken").mockResolvedValue({
            success: false,
            error: { code: "NETWORK_ERROR", message: "Error de red" }
        });
        await expect(authUtils.restoreSession()).resolves.toBe(false);
        expect(secureStoreUtils.delete).not.toHaveBeenCalled();
        expect(setUser).not.toHaveBeenCalled();
        expect(setIsAuthenticated).not.toHaveBeenCalled();
    });

    it("shares a refresh and recognizes requests sent with the previous session revision", async () => {
        jest.spyOn(secureStoreUtils, "get").mockResolvedValue(STORED_REFRESH_TOKEN);
        const refresh = jest.spyOn(ApiUtils, "refreshToken").mockResolvedValue({ success: true, data: LOGIN_RESPONSE });
        const revision = authUtils.getRevision();

        await expect(Promise.all([
            authUtils.restoreSessionResult(revision),
            authUtils.restoreSessionResult(revision)
        ])).resolves.toEqual([{ success: true }, { success: true }]);
        await expect(authUtils.restoreSessionResult(revision)).resolves.toEqual({ success: true });

        expect(refresh).toHaveBeenCalledTimes(1);
    });

    it("does not restore a session invalidated by logout", async () => {
        let resolveRefresh!: (response: Awaited<ReturnType<typeof ApiUtils.refreshToken>>) => void;
        jest.spyOn(secureStoreUtils, "get").mockResolvedValue(STORED_REFRESH_TOKEN);
        jest.spyOn(ApiUtils, "refreshToken").mockReturnValue(
            new Promise((resolve) => {
                resolveRefresh = resolve;
            })
        );
        jest.spyOn(ApiUtils, "logout").mockResolvedValue({ success: true, data: undefined });
        const restoreSession = authUtils.restoreSession();
        await Promise.resolve();
        await authUtils.logout();
        resolveRefresh({ success: true, data: LOGIN_RESPONSE });
        await expect(restoreSession).resolves.toBe(false);
        expect(setUser).not.toHaveBeenCalledWith(USER);
        expect(setIsAuthenticated).not.toHaveBeenCalledWith(true);
    });

    it("clears saved tokens after a pending refresh write finishes during logout", async () => {
        let finishWrite: (() => void) | undefined;
        jest.mocked(secureStoreUtils.set).mockReturnValueOnce(new Promise(resolve => {
            finishWrite = resolve;
        }));
        jest.mocked(secureStoreUtils.get).mockResolvedValue(STORED_REFRESH_TOKEN);
        jest.spyOn(ApiUtils, "refreshToken").mockResolvedValue({ success: true, data: LOGIN_RESPONSE });
        jest.spyOn(ApiUtils, "logout").mockResolvedValue({ success: true, data: undefined });

        const refresh = authUtils.restoreSession();
        await waitFor(() => expect(secureStoreUtils.set).toHaveBeenCalled());
        const logout = authUtils.logout();
        await waitFor(() => expect(setIsAuthenticated).toHaveBeenCalledWith(false));
        expect(secureStoreUtils.delete).not.toHaveBeenCalled();
        finishWrite?.();

        await expect(refresh).resolves.toBe(false);
        await logout;
        expect(secureStoreUtils.delete).toHaveBeenCalledWith("accessToken");
        expect(secureStoreUtils.delete).toHaveBeenCalledWith("refreshToken");
        expect(setIsAuthenticated).not.toHaveBeenCalledWith(true);
    });

    it("deletes the refresh token and clears the session after logout", async () => {
        jest.spyOn(secureStoreUtils, "get").mockResolvedValue(STORED_REFRESH_TOKEN);
        jest.spyOn(ApiUtils, "logout").mockResolvedValue({ success: true, data: undefined });
        await authUtils.logout();
        expect(secureStoreUtils.delete).toHaveBeenCalledWith("accessToken");
        expect(secureStoreUtils.delete).toHaveBeenCalledWith("refreshToken");
        expect(setUser).toHaveBeenCalledWith(null);
        expect(setIsAuthenticated).toHaveBeenCalledWith(false);
    });

    it("keeps the session and displays the error after a failed logout", async () => {
        jest.spyOn(secureStoreUtils, "get").mockResolvedValue(STORED_REFRESH_TOKEN);
        jest.spyOn(ApiUtils, "logout").mockResolvedValue({
            success: false,
            error: { code: "NETWORK_ERROR", message: "Error de red" }
        });
        await authUtils.logout();
        expect(secureStoreUtils.delete).not.toHaveBeenCalled();
        expect(setUser).not.toHaveBeenCalled();
        expect(setIsAuthenticated).not.toHaveBeenCalled();
        expect(showError).toHaveBeenCalledWith({ code: "NETWORK_ERROR", message: "Error de red" });
    });

    it("restores the access token and retries logout when it expires", async () => {
        jest.spyOn(secureStoreUtils, "get").mockResolvedValue(STORED_REFRESH_TOKEN);
        jest.spyOn(ApiUtils, "refreshToken").mockResolvedValue({ success: true, data: LOGIN_RESPONSE });
        jest.spyOn(ApiUtils, "logout")
            .mockResolvedValueOnce({ success: false, error: { code: "INVALID_TOKEN", message: "Token expirado" } })
            .mockResolvedValueOnce({ success: true, data: undefined });

        await authUtils.logout();

        expect(ApiUtils.refreshToken).toHaveBeenCalledWith(STORED_REFRESH_TOKEN);
        expect(ApiUtils.logout).toHaveBeenCalledTimes(2);
        expect(setIsAuthenticated).toHaveBeenCalledWith(false);
    });

    it("adds the access token to subsequent requests", async () => {
        jest.spyOn(ApiUtils, "login").mockResolvedValue({ success: true, data: LOGIN_RESPONSE });
        await authUtils.login(CREDENTIALS);
        const interceptor = jest.mocked(axios.interceptors.request.use).mock.calls[0][0];
        const config = await interceptor!({ headers: {} } as InternalAxiosRequestConfig);
        expect(config.headers.Authorization).toBe("Bearer access-token");
    });
});

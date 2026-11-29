import { renderHook } from "@testing-library/react-native";
import { AppState } from "react-native";
import OperationsProvider, { useOperationContext } from "../../src/components/operations-provider";
import type { ApiErrorResponse } from "../../src/types/api-response";
import ApiClient from "../../src/utils/api-utils";
import SecureStore from "../../src/utils/storage/impl/secure-store";
import UiUtils from "../../src/utils/ui-utils";

const INVALID_TOKEN: ApiErrorResponse = { success: false, error: { code: "INVALID_TOKEN", message: "Token expirado" } };
const CONNECTION_ERROR: ApiErrorResponse = {
    success: false, error: { code: "NETWORK_ERROR", message: "No se pudo conectar con el servidor" }
};

jest.mock("../../src/components/app-context-provider", () => ({
    useAppContext: () => ({ isAuthenticated: false, setIsAuthenticated: jest.fn(), setLoadingState: jest.fn(), setUser: jest.fn() })
}));

describe("OperationsProvider API errors", () => {
    const initialAppState = AppState.currentState;

    beforeEach(() => {
        AppState.currentState = "active";
        jest.spyOn(SecureStore.prototype, "get").mockResolvedValue({ refreshToken: "stored-token" });
        jest.spyOn(SecureStore.prototype, "set").mockResolvedValue();
        jest.spyOn(SecureStore.prototype, "delete").mockResolvedValue();
        jest.spyOn(UiUtils, "showMessage").mockImplementation();
    });

    afterEach(() => {
        AppState.currentState = initialAppState;
        jest.restoreAllMocks();
    });

    it("retries once after refreshing the token and suppresses another token error", async () => {
        jest.spyOn(ApiClient.prototype, "refreshToken").mockResolvedValue({
            success: true,
            data: { accessToken: "access-token", refreshToken: "refresh-token", user: { id: "1", username: "user", roles: [] } }
        });
        const request = jest.fn().mockResolvedValue(INVALID_TOKEN);
        const { result } = await renderHook(useOperationContext, { wrapper: OperationsProvider });

        await expect(result.current.executeApiRequest(request)).resolves.toEqual(INVALID_TOKEN);
        expect(request).toHaveBeenCalledTimes(2);
        expect(UiUtils.showMessage).not.toHaveBeenCalled();
    });

    it("returns the refresh connection error and displays it only once", async () => {
        jest.spyOn(ApiClient.prototype, "refreshToken").mockResolvedValue(CONNECTION_ERROR);
        const request = jest.fn().mockResolvedValue(INVALID_TOKEN);
        const { result } = await renderHook(useOperationContext, { wrapper: OperationsProvider });

        await expect(result.current.executeApiRequest(request)).resolves.toEqual(CONNECTION_ERROR);
        expect(request).toHaveBeenCalledTimes(1);
        expect(UiUtils.showMessage).toHaveBeenCalledTimes(1);
        expect(UiUtils.showMessage).toHaveBeenCalledWith(CONNECTION_ERROR.error.message);
    });

    it("also displays the general validation error for foreground API operations", async () => {
        const validationError: ApiErrorResponse = {
            success: false,
            error: { code: "VALIDATION_FAILED", message: "Datos inválidos", details: [{ field: "name", message: "Campo obligatorio" }] }
        };
        const { result } = await renderHook(useOperationContext, { wrapper: OperationsProvider });

        await expect(result.current.executeApiRequest(async () => validationError)).resolves.toEqual(validationError);
        expect(UiUtils.showMessage).toHaveBeenCalledWith(validationError.error.message);
    });

    it("shows the same connection error for a foreground request", async () => {
        const { result } = await renderHook(useOperationContext, { wrapper: OperationsProvider });

        await expect(result.current.executeApiRequest(async () => CONNECTION_ERROR)).resolves.toEqual(CONNECTION_ERROR);
        expect(UiUtils.showMessage).toHaveBeenCalledWith(CONNECTION_ERROR.error.message);
    });
});

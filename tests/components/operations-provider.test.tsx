import { act, fireEvent, renderHook, screen } from "@testing-library/react-native";
import axios, { AxiosError, create } from "axios";
import { AppState } from "react-native";
import OperationsProvider, { useOperationContext } from "../../src/components/operations-provider";
import type { ApiErrorResponse } from "../../src/types/api-response";
import AxiosApiClient from "../../src/utils/api/impl/axios-api-client";
import SecureStore from "../../src/utils/storage/impl/secure-store";

let mockIsAuthenticated = false;

const INVALID_TOKEN: ApiErrorResponse = { success: false, error: { code: "INVALID_TOKEN", message: "Token expirado" } };
const CONNECTION_ERROR: ApiErrorResponse = {
    success: false, error: { code: "NETWORK_ERROR", message: "No se pudo conectar con el servidor" }
};

jest.mock("../../src/components/app-context-provider", () => ({
    useAppContext: () => ({ isAuthenticated: mockIsAuthenticated, setIsAuthenticated: jest.fn(), setLoadingState: jest.fn(), setUser: jest.fn() })
}));

describe("OperationsProvider API errors", () => {
    const initialAppState = AppState.currentState;

    beforeEach(() => {
        AppState.currentState = "active";
        mockIsAuthenticated = false;
        jest.spyOn(SecureStore.prototype, "get").mockResolvedValue({ refreshToken: "stored-token" });
        jest.spyOn(SecureStore.prototype, "set").mockResolvedValue();
        jest.spyOn(SecureStore.prototype, "delete").mockResolvedValue();
    });

    afterEach(() => {
        AppState.currentState = initialAppState;
        jest.restoreAllMocks();
    });

    it("retries once after refreshing the token and suppresses another token error", async () => {
        jest.spyOn(AxiosApiClient.prototype, "refreshToken").mockResolvedValue({
            success: true,
            data: { accessToken: "access-token", refreshToken: "refresh-token", user: { id: "1", username: "user", roles: [] } }
        });
        const request = jest.fn().mockResolvedValue(INVALID_TOKEN);
        const { result } = await renderHook(useOperationContext, { wrapper: OperationsProvider });

        await expect(result.current.executeApiRequest(request)).resolves.toEqual(INVALID_TOKEN);
        expect(request).toHaveBeenCalledTimes(2);
        expect(screen.queryByText("Token expirado")).toBeNull();
    });

    it("returns the refresh connection error and displays it only once", async () => {
        jest.spyOn(AxiosApiClient.prototype, "refreshToken").mockResolvedValue(CONNECTION_ERROR);
        const request = jest.fn().mockResolvedValue(INVALID_TOKEN);
        const { result } = await renderHook(useOperationContext, { wrapper: OperationsProvider });

        await act(async () => {
            await expect(result.current.executeApiRequest(request)).resolves.toEqual(CONNECTION_ERROR);
        });
        expect(request).toHaveBeenCalledTimes(1);
        expect(screen.getAllByText(CONNECTION_ERROR.error.message)).toHaveLength(1);
        await fireEvent.press(screen.getByRole("button", { name: "Aceptar" }));
        expect(screen.queryByText(CONNECTION_ERROR.error.message)).toBeNull();
    });

    it("also displays the general validation error for foreground API operations", async () => {
        const validationError: ApiErrorResponse = {
            success: false,
            error: { code: "VALIDATION_FAILED", message: "Datos inválidos", details: [{ field: "name", message: "Campo obligatorio" }] }
        };
        const { result } = await renderHook(useOperationContext, { wrapper: OperationsProvider });

        await act(async () => {
            await expect(result.current.executeApiRequest(async () => validationError)).resolves.toEqual(validationError);
        });
        expect(screen.getByText("Datos inválidos\nCampo obligatorio")).toBeTruthy();
        await fireEvent.press(screen.getByRole("button", { name: "Aceptar" }));

        await act(async () => {
            await expect(result.current.executeApiRequest(async () => validationError, { showValidationError: false }))
                .resolves.toEqual(validationError);
        });
        expect(screen.queryByText("Datos inválidos\nCampo obligatorio")).toBeNull();
    });

    it("shows a real client connection failure and can use the API again after recovery", async () => {
        let apiAvailable = false;
        const createClient = create;
        jest.spyOn(axios, "create").mockImplementation(config => {
            return createClient({
                ...config,
                adapter: async (request) => {
                    if (!apiAvailable) {
                        throw new AxiosError("Connection refused", "ECONNREFUSED", request);
                    }

                    return { config: request, data: [], headers: { "data-version": "1" }, status: 200, statusText: "OK" };
                }
            });
        });
        const { result } = await renderHook(useOperationContext, { wrapper: OperationsProvider });

        await act(async () => {
            await expect(result.current.executeApiRequest(client => client.getDevices())).resolves.toEqual(CONNECTION_ERROR);
        });
        expect(screen.getByText(CONNECTION_ERROR.error.message)).toBeTruthy();
        await fireEvent.press(screen.getByRole("button", { name: "Aceptar" }));

        apiAvailable = true;
        await expect(result.current.executeApiRequest(client => client.getDevices())).resolves.toEqual({ success: true, data: [] });
        expect(screen.queryByText(CONNECTION_ERROR.error.message)).toBeNull();
    });

    it("reconnects after the API returns without showing background connection failures", async () => {
        jest.useFakeTimers();
        try {
            mockIsAuthenticated = true;
            const refresh = jest.spyOn(AxiosApiClient.prototype, "refreshSocketSession")
                .mockResolvedValueOnce(INVALID_TOKEN)
                .mockResolvedValue({ success: true, data: undefined });
            jest.spyOn(AxiosApiClient.prototype, "refreshToken").mockResolvedValue(CONNECTION_ERROR);
            const { unmount } = await renderHook(useOperationContext, { wrapper: OperationsProvider });

            expect(refresh).toHaveBeenCalledTimes(1);
            expect(screen.queryByText(CONNECTION_ERROR.error.message)).toBeNull();
            await act(async () => {
                await jest.advanceTimersByTimeAsync(5000);
            });
            expect(refresh).toHaveBeenCalledTimes(2);
            expect(screen.queryByText(CONNECTION_ERROR.error.message)).toBeNull();
            await unmount();
        } finally {
            jest.useRealTimers();
        }
    });
});

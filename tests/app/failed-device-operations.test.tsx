import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import FailedDeviceOperations from "../../src/app/failed-device-operations";
import type ApiClient from "../../src/utils/api/api-client";
import type { AuthUser } from "../../src/types/auth";
import type { FailedDeviceOperationsPage } from "../../src/types/failed-device-operations";
import type { SocketNotification } from "../../src/types/socket-session";

const FIRST_PAGE: FailedDeviceOperationsPage = {
    page: 1, pageSize: 25, hasMore: true,
    data: [{
        id: "first", device_id: "device-1", type: "UPDATE", status: "FAILED", created_at: "2026-12-11T08:30:00Z",
        items: [{
            id: "first-item", router_id: "router-1", ctype: "WIFI", action: "ADD", key: null,
            position: 0, status: "FAILED", new_mac: "AA:BB:CC:DD:EE:FF"
        }]
    }]
};
const SECOND_PAGE: FailedDeviceOperationsPage = {
    page: 2, pageSize: 25, hasMore: false,
    data: [{ ...FIRST_PAGE.data[0], id: "second", device_id: "device-2", type: "DELETE" }]
};
const mockGetFailedDeviceOperations = jest.fn();
const mockResolveFailedDeviceOperationItem = jest.fn();
const mockRedirect = jest.fn<null, [{ href: string }]>(() => null);
const mockAddSocketChangeListener = jest.fn((_listener: (notification: SocketNotification) => void) => () => undefined);
let mockRoles: AuthUser["roles"] = ["NET"];

jest.mock("expo-router", () => ({ Redirect: (props: { href: string }) => mockRedirect(props) }));

jest.mock("../../src/components/app-context-provider", () => ({
    useAppContext: () => ({ isAuthenticated: true, user: { roles: mockRoles }, devices: [{ id: "router-1", name: "Router principal" }] })
}));

const mockExecuteApiRequest = (request: (api: Pick<ApiClient, "getFailedDeviceOperations" | "resolveFailedDeviceOperationItem">) => Promise<unknown>) => {
    return request({
        getFailedDeviceOperations: mockGetFailedDeviceOperations,
        resolveFailedDeviceOperationItem: mockResolveFailedDeviceOperationItem
    });
};
jest.mock("../../src/components/operations-provider", () => ({
    useOperationContext: () => ({ executeApiRequest: mockExecuteApiRequest, addSocketChangeListener: mockAddSocketChangeListener })
}));

describe("FailedDeviceOperations", () => {
    beforeEach(() => {
        mockGetFailedDeviceOperations.mockReset();
        mockResolveFailedDeviceOperationItem.mockReset();
        mockAddSocketChangeListener.mockClear();
        mockRedirect.mockClear();
        mockRoles = ["NET"];
    });

    it("shows failed actions, navigates pages and reloads the newest page after a socket notification", async () => {
        mockGetFailedDeviceOperations
            .mockResolvedValueOnce({ success: true, data: FIRST_PAGE })
            .mockResolvedValueOnce({ success: true, data: SECOND_PAGE })
            .mockResolvedValueOnce({ success: true, data: FIRST_PAGE });
        const { findByText, getByText, getByRole } = await render(<FailedDeviceOperations />);

        expect(await findByText("Actualizar dispositivo")).toBeTruthy();
        expect(getByText("Router: Router principal")).toBeTruthy();
        expect(getByText("MAC nueva: AA:BB:CC:DD:EE:FF")).toBeTruthy();
        await fireEvent.press(getByRole("button", { name: "Siguiente" }));
        expect(await findByText("Borrar dispositivo")).toBeTruthy();
        expect(getByRole("button", { name: "Siguiente" })).toBeDisabled();

        const [listener] = mockAddSocketChangeListener.mock.calls[0];
        await act(async () => {
            listener({ entity: "failed_device_operations", version: "2" });
        });
        expect(await findByText("Actualizar dispositivo")).toBeTruthy();
        expect(mockGetFailedDeviceOperations.mock.calls).toEqual([[{ page: 1 }], [{ page: 2 }], [{ page: 1 }]]);
    });

    it("keeps the first page available for retry when the API fails", async () => {
        mockGetFailedDeviceOperations
            .mockResolvedValueOnce({ success: false, error: { code: "NETWORK_ERROR", message: "Sin conexión" } })
            .mockResolvedValueOnce({ success: true, data: { ...FIRST_PAGE, data: [], hasMore: false } });
        const { findByRole, findByText } = await render(<FailedDeviceOperations />);

        await fireEvent.press(await findByRole("button", { name: "Reintentar" }));
        expect(await findByText("No hay operaciones fallidas.")).toBeTruthy();
    });

    it("confirms a manual resolution and reloads the actions from the API", async () => {
        mockGetFailedDeviceOperations
            .mockResolvedValueOnce({ success: true, data: FIRST_PAGE })
            .mockResolvedValueOnce({ success: true, data: { ...FIRST_PAGE, data: [], hasMore: false } });
        mockResolveFailedDeviceOperationItem.mockResolvedValueOnce({ success: true, data: undefined });
        const { findByRole, findByText, getByText } = await render(<FailedDeviceOperations />);

        await fireEvent.press(await findByRole("button", { name: "Marcar como resuelta" }));
        await fireEvent.press(getByText("Cancelar"));
        expect(mockResolveFailedDeviceOperationItem).not.toHaveBeenCalled();

        await fireEvent.press(await findByRole("button", { name: "Marcar como resuelta" }));
        await fireEvent.press(getByText("Aceptar"));

        expect(mockResolveFailedDeviceOperationItem).toHaveBeenCalledWith({ operationId: "first", itemId: "first-item" });
        expect(await findByText("No hay operaciones fallidas.")).toBeTruthy();
        expect(mockGetFailedDeviceOperations).toHaveBeenCalledTimes(2);
    });

    it("keeps a failed action available when the API cannot confirm the resolution", async () => {
        mockGetFailedDeviceOperations.mockResolvedValueOnce({ success: true, data: FIRST_PAGE });
        mockResolveFailedDeviceOperationItem.mockResolvedValueOnce({
            success: false, error: { code: "NETWORK_ERROR", message: "Sin conexión" }
        });
        const { findByRole, getByText } = await render(<FailedDeviceOperations />);

        await fireEvent.press(await findByRole("button", { name: "Marcar como resuelta" }));
        await fireEvent.press(getByText("Aceptar"));

        expect(await findByRole("button", { name: "Marcar como resuelta" })).toBeEnabled();
        expect(mockGetFailedDeviceOperations).toHaveBeenCalledTimes(1);
    });

    it("returns to the device tabs for a user without the NET role", async () => {
        mockRoles = ["FTP"];
        await render(<FailedDeviceOperations />);

        await waitFor(() => expect(mockRedirect).toHaveBeenCalledWith({ href: "/tab-nav-screens" }));
        expect(mockGetFailedDeviceOperations).not.toHaveBeenCalled();
    });
});

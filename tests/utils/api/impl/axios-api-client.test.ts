import axios, { isAxiosError } from "axios";
import AxiosApiClient from "../../../../src/utils/api/impl/axios-api-client";
import type { Storage } from "../../../../src/utils/storage/storage";
import type { FailedDeviceOperationsPage } from "../../../../src/types/failed-device-operations";
import type { SocketSession } from "../../../../src/types/socket-session";
import { LoginResponse } from "../../../../src/types/auth";
import { CreateDeviceRequest, Device, UpdateDeviceRequest } from "../../../../src/types/devices";

jest.mock("axios");

class MockWebSocket {
    static readonly OPEN = 1;
    static instances: MockWebSocket[] = [];
    readonly send = jest.fn();
    readonly close = jest.fn();
    onopen: (() => void) | null = null;
    onmessage: ((event: { data: string }) => void) | null = null;
    onerror: (() => void) | null = null;
    onclose: (() => void) | null = null;
    readyState = 0;

    constructor(readonly url: string) {
        MockWebSocket.instances.push(this);
    }
}

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "https://api.test";
const SOCKET_SESSION: SocketSession = { id: "socket-1", expiresAt: "2027-01-01T00:00:00.000Z" };
const STORAGE: Storage = { get: jest.fn(), set: jest.fn(), delete: jest.fn() };
let ApiUtils: AxiosApiClient;
const DEVICE: Device = { id: "device-1", name: "Laptop", type: "CLIENT", connections: [{ mac: "AA:BB", ctype: "WIFI" }] };
const CREATE_DEVICE: CreateDeviceRequest = { name: "Laptop", type: "CLIENT", connections: DEVICE.connections };
const UPDATE_DEVICE: UpdateDeviceRequest = { id: DEVICE.id, name: "Desktop" };
const LOGIN_RESPONSE: LoginResponse = {
    user: { id: "user-1", username: "ronin", roles: ["ADMIN"] },
    accessToken: "access-token",
    refreshToken: "refresh-token",
};

describe("ApiUtils", () => {
    const OriginalWebSocket = global.WebSocket;

    beforeAll(() => {
        global.WebSocket = MockWebSocket as unknown as typeof WebSocket;
    });

    beforeEach(() => {
        jest.clearAllMocks();
        MockWebSocket.instances = [];
        ApiUtils = new AxiosApiClient({ apiUrl: API_URL, storage: STORAGE, httpClient: axios });
    });

    afterAll(() => {
        global.WebSocket = OriginalWebSocket;
    });

    it("subscribes once and forwards socket notifications", async () => {
        jest.mocked(STORAGE.get).mockResolvedValue("access-token");
        jest.mocked(axios.post).mockResolvedValue({ data: { id: "socket-1", expiresAt: "2026-10-29T20:00:00.000Z" } });
        const listener = jest.fn();
        ApiUtils.addSocketChangeListener(listener);

        expect(await ApiUtils.refreshSocketSession()).toEqual({ success: true, data: undefined });
        await Promise.resolve();
        const socket = MockWebSocket.instances[0];
        socket?.onopen?.();
        socket?.onmessage?.({ data: JSON.stringify({ entity: "devices", version: "1" }) });

        expect(socket?.url).toBe("wss://api.test/events/socket-1");
        expect(socket?.send).toHaveBeenCalledWith(JSON.stringify({ accessToken: "access-token", entities: ["devices", "whitelist", "failed_device_operations"] }));
        expect(socket?.send).toHaveBeenCalledTimes(1);
        expect(listener).toHaveBeenCalledWith({ entity: "devices", version: "1" });
    });

    it("ignores notifications produced by the current client", async () => {
        jest.mocked(STORAGE.get).mockResolvedValue("access-token");
        jest.mocked(axios.get).mockResolvedValue({ data: [DEVICE], headers: { "data-version": "12" } });
        jest.mocked(axios.post).mockResolvedValue({ data: { id: "socket-1", expiresAt: "2026-10-29T20:00:00.000Z" } });
        const listener = jest.fn();
        ApiUtils.addSocketChangeListener(listener);
        await ApiUtils.getDevices();
        await ApiUtils.refreshSocketSession();
        await Promise.resolve();
        const socket = MockWebSocket.instances[0];
        socket?.onopen?.();

        socket?.onmessage?.({ data: JSON.stringify({ entity: "devices", version: "12" }) });
        expect(listener).not.toHaveBeenCalled();
        socket?.onmessage?.({ data: JSON.stringify({ entity: "devices", version: "13" }) });
        expect(listener).toHaveBeenCalledWith({ entity: "devices", version: "13" });
    });

    it("passes the failed operation filters and ignores a notification for the loaded version", async () => {
        const query = { page: 1, pageSize: 10, deviceId: "device-1", routerId: "router-1", type: "UPDATE" } as const;
        const data: FailedDeviceOperationsPage = {
            page: 1, pageSize: 10, hasMore: false,
            data: [{
                id: "operation-1", device_id: "device-1", type: "UPDATE", status: "FAILED", created_at: "2026-12-11T08:30:00Z",
                items: [{ id: "item-1", router_id: "router-1", ctype: "WIFI", action: null, key: null, position: 0, status: "FAILED", new_mac: "AA:BB" }]
            }]
        };
        jest.mocked(axios.get).mockResolvedValueOnce({ data, headers: { "data-version": "4" } });
        jest.mocked(axios.post).mockResolvedValueOnce({ data: SOCKET_SESSION });
        jest.mocked(STORAGE.get).mockResolvedValue("access-token");
        const listener = jest.fn();
        ApiUtils.addSocketChangeListener(listener);

        await expect(ApiUtils.getFailedDeviceOperations(query)).resolves.toEqual({ success: true, data });
        expect(axios.get).toHaveBeenCalledWith(`${API_URL}/operations/devices/failed`, { params: query });

        await ApiUtils.refreshSocketSession();
        const [socket] = MockWebSocket.instances;
        socket.onopen?.();
        socket.onmessage?.({ data: JSON.stringify({ entity: "failed_device_operations", version: "4" }) });
        expect(listener).not.toHaveBeenCalled();
        socket.onmessage?.({ data: JSON.stringify({ entity: "failed_device_operations", version: "5" }) });
        expect(listener).toHaveBeenCalledWith({ entity: "failed_device_operations", version: "5" });
    });

    it("confirms a manually resolved action through the device operations endpoint", async () => {
        jest.mocked(axios.patch).mockResolvedValueOnce({ status: 204, data: "" });

        await expect(ApiUtils.resolveFailedDeviceOperationItem({ operationId: "operation-1", itemId: "item-1" }))
            .resolves.toEqual({ success: true, data: undefined });
        expect(axios.patch).toHaveBeenCalledWith(
            `${API_URL}/operations/devices/operation-1/items/item-1`, { resolved: true }
        );
    });

    it("reuses an in-flight socket session request", async () => {
        jest.mocked(STORAGE.get).mockResolvedValue("access-token");
        jest.mocked(axios.post).mockResolvedValue({ data: { id: "socket-1", expiresAt: "2026-10-29T20:00:00.000Z" } });

        await Promise.all([ApiUtils.refreshSocketSession(), ApiUtils.refreshSocketSession()]);
        expect(axios.post).toHaveBeenCalledTimes(1);
    });

    it("reuses a pending session request and opens the socket on resume", async () => {
        jest.mocked(STORAGE.get).mockResolvedValue("access-token");
        let finishRequest: ((response: { data: SocketSession }) => void) | undefined;
        jest.mocked(axios.post).mockReturnValueOnce(new Promise((resolve) => {
            finishRequest = resolve;
        }));

        const pending = ApiUtils.refreshSocketSession();
        ApiUtils.suspendSocketSession();
        const resumed = ApiUtils.refreshSocketSession();
        finishRequest?.({ data: SOCKET_SESSION });
        await Promise.all([pending, resumed]);

        expect(axios.post).toHaveBeenCalledTimes(1);
        expect(MockWebSocket.instances.map(({ url }) => url)).toEqual(["wss://api.test/events/socket-1"]);
    });

    it("keeps the socket closed in the background when an expired session is replaced", async () => {
        jest.mocked(STORAGE.get).mockResolvedValue("access-token");
        jest.mocked(axios.post).mockResolvedValueOnce({ data: SOCKET_SESSION });
        await ApiUtils.refreshSocketSession();
        const [initialSocket] = MockWebSocket.instances;
        initialSocket.onopen?.();

        let failRenewal: ((reason: unknown) => void) | undefined;
        jest.mocked(axios.post)
            .mockReturnValueOnce(new Promise((_, reject) => {
                failRenewal = reject;
            }))
            .mockResolvedValueOnce({ data: { ...SOCKET_SESSION, id: "socket-2" } });
        jest.mocked(isAxiosError).mockReturnValueOnce(true);
        const renewal = ApiUtils.refreshSocketSession();
        ApiUtils.suspendSocketSession();
        failRenewal?.({ response: { data: { code: "SOCKET_SESSION_NOT_FOUND", message: "Session expired" } } });
        await renewal;

        expect(initialSocket.close).toHaveBeenCalled();
        expect(MockWebSocket.instances).toHaveLength(1);
    });

    it("ignores a pending token read from before suspension after a quick resume", async () => {
        let finishTokenRead: ((token: string) => void) | undefined;
        jest.mocked(STORAGE.get)
            .mockReturnValueOnce(new Promise((resolve) => {
                finishTokenRead = resolve;
            }))
            .mockResolvedValueOnce("access-token");
        jest.mocked(axios.post).mockResolvedValue({ data: SOCKET_SESSION });

        await ApiUtils.refreshSocketSession();
        ApiUtils.suspendSocketSession();
        const resumed = ApiUtils.refreshSocketSession();
        finishTokenRead?.("access-token");
        await resumed;

        expect(MockWebSocket.instances).toHaveLength(1);
    });

    it("keeps the resumed connection when the old socket closes late", async () => {
        jest.mocked(STORAGE.get).mockResolvedValue("access-token");
        jest.mocked(axios.post).mockResolvedValue({ data: SOCKET_SESSION });

        await ApiUtils.refreshSocketSession();
        const [initialSocket] = MockWebSocket.instances;
        ApiUtils.suspendSocketSession();
        await ApiUtils.refreshSocketSession();
        initialSocket.onclose?.();
        await ApiUtils.refreshSocketSession();

        expect(MockWebSocket.instances).toHaveLength(2);
    });

    it("ignores an obsolete socket session response after clearing the session", async () => {
        jest.mocked(STORAGE.get).mockResolvedValue("access-token");
        let finishRequest: ((response: { data: SocketSession }) => void) | undefined;
        jest.mocked(axios.post).mockReturnValueOnce(new Promise(resolve => {
            finishRequest = resolve;
        })).mockResolvedValueOnce({ data: { ...SOCKET_SESSION, id: "replacement" } });

        const previous = ApiUtils.refreshSocketSession();
        ApiUtils.clearSocketSession();
        await ApiUtils.refreshSocketSession();
        finishRequest?.({ data: SOCKET_SESSION });
        await previous;

        expect(MockWebSocket.instances.map(({ url }) => url)).toEqual(["wss://api.test/events/replacement"]);
    });

    it("requests reconnection when sending the initial subscription fails", async () => {
        jest.mocked(STORAGE.get).mockResolvedValue("access-token");
        jest.mocked(axios.post).mockResolvedValueOnce({ data: SOCKET_SESSION });
        const reconnect = jest.fn();
        ApiUtils.addSocketReconnectListener(reconnect);
        await ApiUtils.refreshSocketSession();
        const [socket] = MockWebSocket.instances;
        socket.send.mockImplementationOnce(() => {
            throw new Error("Connection interrupted");
        });

        expect(() => socket.onopen?.()).not.toThrow();
        await Promise.resolve();
        await Promise.resolve();
        expect(socket.close).toHaveBeenCalled();
        expect(reconnect).toHaveBeenCalledTimes(1);
    });

    it("clears entity versions with the local socket session", async () => {
        jest.mocked(axios.get).mockResolvedValue({ data: [DEVICE], headers: { "data-version": "12" } });
        await ApiUtils.getDevices();
        ApiUtils.clearSocketSession();
        expect(ApiUtils.getDevicesVersion()).toBe("0");
        expect(ApiUtils.getWhitelistVersion()).toBe("0");
    });

    it("clears the socket session when the server returns an error", async () => {
        jest.mocked(STORAGE.get).mockResolvedValue("access-token");
        jest.mocked(axios.post).mockResolvedValue({ data: { id: "socket-1", expiresAt: "2026-10-29T20:00:00.000Z" } });
        await ApiUtils.refreshSocketSession();
        await Promise.resolve();
        const socket = MockWebSocket.instances[0];
        socket?.onopen?.();
        socket?.onmessage?.({ data: JSON.stringify({ code: "INVALID_TOKEN", message: "Token inválido" }) });

        expect(socket?.close).toHaveBeenCalled();
        jest.mocked(axios.post).mockClear();
        await ApiUtils.refreshSocketSession();
        expect(axios.post).toHaveBeenCalledWith(`${API_URL}/socket-sessions`);
    });

    it("logs in with credentials", async () => {
        jest.mocked(axios.post).mockResolvedValue({ data: LOGIN_RESPONSE });
        const request = { username: "ronin", password: "secret" };
        expect(await ApiUtils.login(request)).toEqual({ success: true, data: LOGIN_RESPONSE });
        expect(axios.post).toHaveBeenCalledWith(`${API_URL}/auth`, request, { timeout: 10000 });
    });

    it("refreshes authentication tokens", async () => {
        jest.mocked(axios.post).mockResolvedValue({ data: LOGIN_RESPONSE });
        const request = { refreshToken: "refresh-token" };
        expect(await ApiUtils.refreshToken(request)).toEqual({ success: true, data: LOGIN_RESPONSE });
        expect(axios.post).toHaveBeenCalledWith(`${API_URL}/auth/refresh`, request, { timeout: 10000 });
    });

    it("logs out", async () => {
        jest.mocked(axios.delete).mockResolvedValue({ data: undefined });
        const request = { refreshToken: "refresh-token" };
        expect(await ApiUtils.logout(request)).toEqual({ success: true, data: undefined });
        expect(axios.delete).toHaveBeenCalledWith(`${API_URL}/auth`, { data: request });
    });

    it("updates the current username", async () => {
        const request = { id: "user-1", username: "new-username" };
        const response = { username: "new-username" };
        jest.mocked(axios.put).mockResolvedValue({ data: response });
        expect(await ApiUtils.updateUsername(request)).toEqual({ success: true, data: response });
        expect(axios.put).toHaveBeenCalledWith(`${API_URL}/users`, request);
    });

    it("updates the current password", async () => {
        jest.mocked(axios.patch).mockResolvedValue({ data: undefined });
        const request = { currentPassword: "current-password", newPassword: "new-password" };
        expect(await ApiUtils.updatePassword(request)).toEqual({ success: true, data: undefined });
        expect(axios.patch).toHaveBeenCalledWith(`${API_URL}/users/password`, request);
    });

    it("returns all devices", async () => {
        jest.mocked(axios.get).mockResolvedValue({ data: [DEVICE], headers: { "data-version": "12" } });
        expect(await ApiUtils.getDevices()).toEqual({ success: true, data: [DEVICE] });
        expect(ApiUtils.getDevicesVersion()).toBe("12");
        expect(axios.get).toHaveBeenCalledWith(`${API_URL}/devices`);
    });

    it("returns allowed devices for a router", async () => {
        jest.mocked(axios.get).mockResolvedValue({ data: [DEVICE], headers: { "devices-version": "13", "whitelist-version": "7" } });
        expect(await ApiUtils.getAllowedDevices("router-1")).toEqual({ success: true, data: [DEVICE] });
        expect(ApiUtils.getDevicesVersion()).toBe("13");
        expect(ApiUtils.getWhitelistVersion()).toBe("7");
        expect(axios.get).toHaveBeenCalledWith(`${API_URL}/devices/allowed/router-1`);
    });

    it("returns not allowed devices for a router", async () => {
        jest.mocked(axios.get).mockResolvedValue({ data: [DEVICE], headers: { "devices-version": "14", "whitelist-version": "8" } });
        expect(await ApiUtils.getNotAllowedDevices("router-1")).toEqual({ success: true, data: [DEVICE] });
        expect(ApiUtils.getDevicesVersion()).toBe("14");
        expect(ApiUtils.getWhitelistVersion()).toBe("8");
        expect(axios.get).toHaveBeenCalledWith(`${API_URL}/devices/notallowed/router-1`);
    });

    it("creates a device", async () => {
        jest.mocked(axios.post).mockResolvedValue({ data: DEVICE });
        expect(await ApiUtils.createDevice(CREATE_DEVICE)).toEqual({ success: true, data: DEVICE });
        expect(ApiUtils.getDevicesVersion()).toBe("1");
        expect(axios.post).toHaveBeenCalledWith(`${API_URL}/devices`, CREATE_DEVICE);
    });

    it("updates a device", async () => {
        jest.mocked(axios.put).mockResolvedValue({ data: DEVICE });
        expect(await ApiUtils.updateDevice(UPDATE_DEVICE)).toEqual({ success: true, data: DEVICE });
        expect(ApiUtils.getDevicesVersion()).toBe("1");
        expect(axios.put).toHaveBeenCalledWith(`${API_URL}/devices`, UPDATE_DEVICE);
    });

    it("deletes a device", async () => {
        jest.mocked(axios.delete).mockResolvedValue({ data: { id: DEVICE.id } });
        expect(await ApiUtils.deleteDevice(DEVICE.id)).toEqual({ success: true, data: { id: DEVICE.id } });
        expect(ApiUtils.getDevicesVersion()).toBe("1");
        expect(axios.delete).toHaveBeenCalledWith(`${API_URL}/devices/${DEVICE.id}`);
    });

    it("creates a mobile router control panel session", async () => {
        const session = { id: "session-1", url: "https://cpanel.example/viewer", expiresAt: "2026-10-26T17:30:00.000Z" };
        jest.mocked(axios.post).mockResolvedValue({ data: session });
        expect(await ApiUtils.createRouterCpanelSession("router-1", "dark")).toEqual({ success: true, data: session });
        expect(axios.post).toHaveBeenCalledWith(`${API_URL}/devices/router-1/cpanel`, {
            clientType: "mobile",
            language: "es-ES",
            theme: "dark"
        });
    });

    it("navigates within a router control panel session", async () => {
        jest.mocked(axios.post).mockResolvedValue({ data: undefined });
        expect(await ApiUtils.navigateRouterCpanelSession("session-1", "back")).toEqual({ success: true, data: undefined });
        expect(axios.post).toHaveBeenCalledWith(`${API_URL}/devices/cpanel/session-1/navigation`, { action: "back" });
    });

    it("closes a router control panel session", async () => {
        jest.mocked(axios.delete).mockResolvedValue({ data: undefined });
        expect(await ApiUtils.closeRouterCpanelSession("session-1")).toEqual({ success: true, data: undefined });
        expect(axios.delete).toHaveBeenCalledWith(`${API_URL}/devices/cpanel/session-1`);
    });

    it("creates a whitelist entry with the router id in the URL", async () => {
        jest.mocked(axios.post).mockResolvedValue({ data: { id: DEVICE.id, mac: "AA:BB" } });
        expect(await ApiUtils.createWhitelist({ routerId: "router-1", id: DEVICE.id, mac: "AA:BB" })).toEqual({
            success: true,
            data: { id: DEVICE.id, mac: "AA:BB" },
        });
        expect(ApiUtils.getWhitelistVersion()).toBe("1");
        expect(axios.post).toHaveBeenCalledWith(`${API_URL}/whitelist/router-1`, { id: DEVICE.id, mac: "AA:BB" });
    });

    it("deletes a whitelist entry with the MAC in the request body", async () => {
        jest.mocked(axios.delete).mockResolvedValue({ data: { id: DEVICE.id, mac: "AA:BB" } });
        expect(await ApiUtils.deleteWhitelist({ routerId: "router-1", id: DEVICE.id, mac: "AA:BB" })).toEqual({
            success: true,
            data: { id: DEVICE.id, mac: "AA:BB" },
        });
        expect(ApiUtils.getWhitelistVersion()).toBe("1");
        expect(axios.delete).toHaveBeenCalledWith(`${API_URL}/whitelist/router-1`, {
            data: { id: DEVICE.id, mac: "AA:BB" }
        });
    });

    it("returns the API error when the request fails with a response", async () => {
        const error = { code: "VALIDATION_FAILED", message: "Datos inválidos" };
        jest.mocked(axios.get).mockRejectedValue({ response: { data: error } });
        jest.mocked(isAxiosError).mockReturnValueOnce(true);
        expect(await ApiUtils.getDevices()).toEqual({ success: false, error });
    });

    it("preserves valid details from a JSON error and drops invalid entries", async () => {
        const detail = { field: "name", message: "Campo obligatorio" };
        const data = JSON.stringify({ code: "VALIDATION_FAILED", message: "Datos inválidos", details: [null, detail, { field: 1 }] });
        jest.mocked(axios.get).mockRejectedValue({ response: { status: 422, data } });
        jest.mocked(isAxiosError).mockReturnValueOnce(true);

        expect(await ApiUtils.getDevices()).toEqual({
            success: false, error: { code: "VALIDATION_FAILED", message: "Datos inválidos", details: [detail] }
        });
    });

    it("rejects a malformed device listing returned with status 200", async () => {
        jest.mocked(axios.get).mockResolvedValue({ data: "<html>Unavailable</html>", headers: {} });

        expect(await ApiUtils.getDevices()).toEqual({
            success: false, error: { code: "INVALID_API_RESPONSE", message: "El servidor devolvió una respuesta inválida" }
        });
    });

    it("does not accept an outage page as a successful logout", async () => {
        jest.mocked(axios.delete).mockResolvedValue({ data: "<html>Unavailable</html>" });

        expect(await ApiUtils.logout({ refreshToken: "token" })).toEqual({
            success: false, error: { code: "INVALID_API_RESPONSE", message: "El servidor devolvió una respuesta inválida" }
        });
    });

    it("rejects an incomplete authentication response instead of restoring the session", async () => {
        jest.mocked(axios.post).mockResolvedValue({ data: { accessToken: "access-token" } });

        expect(await ApiUtils.refreshToken({ refreshToken: "old-token" })).toEqual({
            success: false, error: { code: "INVALID_API_RESPONSE", message: "El servidor devolvió una respuesta inválida" }
        });
    });

    it.each(["ERR_NETWORK", "ECONNREFUSED", "ECONNABORTED", "ETIMEDOUT", "ENOTFOUND"])(
        "returns the standard connection error for %s",
        async (code) => {
            jest.mocked(axios.get).mockRejectedValue({ code });
            jest.mocked(isAxiosError).mockReturnValueOnce(true);
            expect(await ApiUtils.getDevices()).toEqual({
                success: false, error: { code: "NETWORK_ERROR", message: "No se pudo conectar con el servidor" }
            });
        }
    );

    it.each([502, 503, 504])("returns the standard connection error for a gateway response with status %i", async (status) => {
        jest.mocked(axios.post).mockRejectedValue({ response: { status, data: "<html>Unavailable</html>" } });
        jest.mocked(isAxiosError).mockReturnValueOnce(true);
        expect(await ApiUtils.login({ username: "ronin", password: "secret" })).toEqual({
            success: false, error: { code: "NETWORK_ERROR", message: "No se pudo conectar con el servidor" }
        });
    });

    it("normalizes a network error returned by the API", async () => {
        jest.mocked(axios.get).mockRejectedValue({ response: { status: 503, data: { code: "NETWORK_ERROR", message: "Unavailable" } } });
        jest.mocked(isAxiosError).mockReturnValueOnce(true);
        expect(await ApiUtils.getDevices()).toEqual({
            success: false, error: { code: "NETWORK_ERROR", message: "No se pudo conectar con el servidor" }
        });
    });

    it("provides a generic error for an unstructured HTTP rejection", async () => {
        jest.mocked(axios.get).mockRejectedValue({ response: { status: 403, data: "<html>Forbidden</html>" } });
        jest.mocked(isAxiosError).mockReturnValueOnce(true);
        expect(await ApiUtils.getDevices()).toEqual({
            success: false, error: { code: "API_OPERATION_FAILED", message: "No se pudo completar la operación" }
        });
    });
});

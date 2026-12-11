import { fireEvent, render, waitFor } from "@testing-library/react-native";
import DeviceList from "../../../src/app/tab-nav-screens/index";
import type { Device } from "../../../src/types/devices";

const DEVICE: Device = { id: "client", name: "Laptop", type: "CLIENT", connections: [] };
const mockSetDevices = jest.fn();
const mockSetLastDevice = jest.fn();
const mockExecuteApiRequest = jest.fn();
const mockAddSocketChangeListener = jest.fn(() => () => undefined);

jest.mock("../../../src/components/app-context-provider", () => ({
    useAppContext: () => ({
        isAuthenticated: true, isLoading: false, devices: [DEVICE], lastDevice: DEVICE,
        setDevices: mockSetDevices, setLastDevice: mockSetLastDevice
    })
}));

jest.mock("../../../src/components/operations-provider", () => ({
    useOperationContext: () => ({ executeApiRequest: mockExecuteApiRequest, addSocketChangeListener: mockAddSocketChangeListener })
}));

it("clears the stale device selection on disconnection and can load devices again", async () => {
    mockExecuteApiRequest
        .mockResolvedValueOnce({ success: false, error: { code: "NETWORK_ERROR", message: "Sin conexión" } })
        .mockResolvedValueOnce({ success: true, data: [DEVICE] });
    const { getByText } = await render(<DeviceList />);

    await waitFor(() => {
        expect(mockSetDevices).toHaveBeenCalledWith([]);
        expect(mockSetLastDevice).toHaveBeenCalledWith(null);
    });

    await fireEvent(getByText("Nombre:"), "refresh");
    expect(mockSetDevices).toHaveBeenLastCalledWith([DEVICE]);
    expect(mockSetLastDevice).toHaveBeenLastCalledWith(DEVICE);
});

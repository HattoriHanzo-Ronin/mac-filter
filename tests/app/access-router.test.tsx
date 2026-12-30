import { fireEvent, render, waitFor } from "@testing-library/react-native";
import AccessRouter from "../../src/app/access-router";
import type ApiClient from "../../src/utils/api/api-client";

type PanelClient = Pick<ApiClient, "createRouterCpanelSession" | "navigateRouterCpanelSession" | "closeRouterCpanelSession">;

const mockPanelClient = {
    createRouterCpanelSession: jest.fn(),
    navigateRouterCpanelSession: jest.fn(),
    closeRouterCpanelSession: jest.fn()
};
const mockExecuteApiRequest = (request: (client: PanelClient) => Promise<unknown>) => request(mockPanelClient);

jest.mock("react-native-webview", () => ({ WebView: () => null }));

jest.mock("../../src/components/app-context-provider", () => ({
    useAppContext: () => ({ isAuthenticated: true, lastDevice: { id: "router-1", type: "ROUTER" } })
}));

jest.mock("../../src/components/operations-provider", () => ({
    useOperationContext: () => ({ executeApiRequest: mockExecuteApiRequest })
}));

it("creates a new panel session after navigation fails", async () => {
    const { createRouterCpanelSession, navigateRouterCpanelSession, closeRouterCpanelSession } = mockPanelClient;
    createRouterCpanelSession
        .mockResolvedValueOnce({ success: true, data: { id: "expired", url: "https://panel.test/expired" } })
        .mockResolvedValueOnce({ success: true, data: { id: "replacement", url: "https://panel.test/replacement" } });
    navigateRouterCpanelSession
        .mockResolvedValueOnce({ success: false, error: { code: "SESSION_NOT_FOUND", message: "Sesión caducada" } })
        .mockResolvedValueOnce({ success: true, data: undefined });
    closeRouterCpanelSession.mockResolvedValue({ success: true, data: undefined });
    const { getByLabelText, getByRole, queryByRole } = await render(<AccessRouter />);

    await waitFor(() => expect(getByLabelText("Recargar panel")).toBeEnabled());
    await fireEvent.press(getByLabelText("Recargar panel"));
    expect(navigateRouterCpanelSession).toHaveBeenLastCalledWith("expired", "reload");
    expect(getByLabelText("Recargar panel")).toBeDisabled();

    await fireEvent.press(getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(getByLabelText("Recargar panel")).toBeEnabled());
    expect(closeRouterCpanelSession).toHaveBeenCalledWith("expired");
    expect(queryByRole("button", { name: "Reintentar" })).toBeNull();
    await fireEvent.press(getByLabelText("Recargar panel"));
    expect(navigateRouterCpanelSession).toHaveBeenLastCalledWith("replacement", "reload");
});

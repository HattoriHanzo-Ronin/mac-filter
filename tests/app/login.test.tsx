import { fireEvent, render, waitFor } from "@testing-library/react-native";
import Login from "../../src/app/index";

const mockLoginResult = jest.fn();
const mockRestoreSessionResult = jest.fn();
const mockAuthUtils = { loginResult: mockLoginResult, restoreSessionResult: mockRestoreSessionResult };
const mockRedirect = jest.fn<null, [{ href: string }]>(() => null);
let mockIsAuthenticated = false;
let mockIsLoading = false;

jest.mock("expo-router", () => ({ Redirect: (props: { href: string }) => mockRedirect(props) }));

jest.mock("../../src/components/app-context-provider", () => ({
    useAppContext: () => ({
        isAuthenticated: mockIsAuthenticated,
        isLoading: mockIsLoading
    })
}));

jest.mock("../../src/components/operations-provider", () => ({
    useOperationContext: () => ({ authUtils: mockAuthUtils })
}));

describe("Login", () => {
    beforeEach(() => {
        mockLoginResult.mockReset().mockResolvedValue({ success: false });
        mockRedirect.mockClear();
        mockIsAuthenticated = false;
        mockRestoreSessionResult.mockReset().mockResolvedValue({ success: false });
        mockIsLoading = false;
    });

    it("restores the session and submits trimmed credentials", async () => {
        const { getByLabelText, getByRole } = await render(<Login />);

        await waitFor(() => expect(mockRestoreSessionResult).toHaveBeenCalled());
        await fireEvent.changeText(getByLabelText("Usuario"), "  test_user  ");
        await fireEvent.changeText(getByLabelText("Contraseña"), "secret");
        await fireEvent.press(getByRole("button", { name: "Entrar" }));

        await waitFor(() =>
            expect(mockLoginResult).toHaveBeenCalledWith({ username: "test_user", password: "secret" })
        );
    });

    it("allows retrying the same credentials after a failed login while global loading is active", async () => {
        mockIsLoading = true;
        const { getByLabelText, getByRole } = await render(<Login />);

        await fireEvent.changeText(getByLabelText("Usuario"), "test_user");
        await fireEvent.changeText(getByLabelText("Contraseña"), "secret");
        await fireEvent.press(getByRole("button", { name: "Entrar" }));
        await fireEvent.press(getByRole("button", { name: "Entrar" }));

        const credentials = { username: "test_user", password: "secret" };
        expect(mockLoginResult.mock.calls).toEqual([[credentials], [credentials]]);
    });

    it.each(["NETWORK_ERROR", "INVALID_API_RESPONSE"])("stays on login after %s even with an older authenticated session", async (code) => {
        mockIsAuthenticated = true;
        mockRestoreSessionResult
            .mockResolvedValueOnce({ success: false, error: { code, message: "No se pudo recuperar la sesión" } })
            .mockResolvedValueOnce({ success: true });
        const { findByRole, queryByRole } = await render(<Login />);

        const retry = await findByRole("button", { name: "Reintentar sesión guardada" });
        expect(mockRedirect).not.toHaveBeenCalled();

        await fireEvent.press(retry);

        expect(mockRestoreSessionResult).toHaveBeenCalledTimes(2);
        expect(queryByRole("button", { name: "Reintentar sesión guardada" })).toBeNull();
        expect(mockRedirect).toHaveBeenCalledWith({ href: "/tab-nav-screens" });
    });

    it("opens the device list only after a successful manual login when the previous session is still active", async () => {
        mockIsAuthenticated = true;
        mockLoginResult.mockResolvedValueOnce({ success: false }).mockResolvedValueOnce({ success: true });
        const { getByLabelText, getByRole } = await render(<Login />);

        await fireEvent.changeText(getByLabelText("Usuario"), "test_user");
        await fireEvent.changeText(getByLabelText("Contraseña"), "secret");
        await fireEvent.press(getByRole("button", { name: "Entrar" }));
        expect(mockRedirect).not.toHaveBeenCalled();

        await fireEvent.press(getByRole("button", { name: "Entrar" }));
        expect(mockRedirect).toHaveBeenCalledWith({ href: "/tab-nav-screens" });
    });

    it("shows validation messages returned by the API", async () => {
        mockLoginResult.mockResolvedValue({ success: false, details: [{ field: "username", message: "Usuario incorrecto" }] });
        const { findByText, getByLabelText, getByRole } = await render(<Login />);

        await fireEvent.changeText(getByLabelText("Usuario"), "test_user");
        await fireEvent.changeText(getByLabelText("Contraseña"), "secret");
        await fireEvent.press(getByRole("button", { name: "Entrar" }));

        expect(await findByText("- Usuario incorrecto")).toBeTruthy();
    });
});

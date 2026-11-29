import { fireEvent, render, waitFor } from "@testing-library/react-native";
import Login from "../../src/app/index";

const mockLogin = jest.fn();
const mockRestoreSessionResult = jest.fn();
const mockAuthUtils = { login: mockLogin, restoreSessionResult: mockRestoreSessionResult };
let mockIsLoading = false;

jest.mock("../../src/components/app-context-provider", () => ({
    useAppContext: () => ({
        isAuthenticated: false,
        isLoading: mockIsLoading
    })
}));

jest.mock("../../src/components/operations-provider", () => ({
    useOperationContext: () => ({ authUtils: mockAuthUtils })
}));

describe("Login", () => {
    beforeEach(() => {
        mockLogin.mockReset().mockResolvedValue(undefined);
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
            expect(mockLogin).toHaveBeenCalledWith({ username: "test_user", password: "secret" })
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
        expect(mockLogin.mock.calls).toEqual([[credentials], [credentials]]);
    });

    it("offers a saved-session retry after a connection failure", async () => {
        mockRestoreSessionResult
            .mockResolvedValueOnce({ success: false, error: { code: "NETWORK_ERROR", message: "No se pudo conectar con el servidor" } })
            .mockResolvedValueOnce({ success: true });
        const { findByRole, queryByRole } = await render(<Login />);

        await fireEvent.press(await findByRole("button", { name: "Reintentar sesión guardada" }));

        expect(mockRestoreSessionResult).toHaveBeenCalledTimes(2);
        expect(queryByRole("button", { name: "Reintentar sesión guardada" })).toBeNull();
    });

    it("shows validation messages returned by the API", async () => {
        mockLogin.mockResolvedValue([{ field: "username", message: "Usuario incorrecto" }]);
        const { findByText, getByLabelText, getByRole } = await render(<Login />);

        await fireEvent.changeText(getByLabelText("Usuario"), "test_user");
        await fireEvent.changeText(getByLabelText("Contraseña"), "secret");
        await fireEvent.press(getByRole("button", { name: "Entrar" }));

        expect(await findByText("- Usuario incorrecto")).toBeTruthy();
    });
});

import { fireEvent, render } from "@testing-library/react-native";
import type { PropsWithChildren, ReactNode } from "react";
import { BackHandler } from "react-native";
import RootLayout from "../../src/app/_layout";

const mockReplace = jest.fn();

jest.mock("expo-router", () => ({
    router: { replace: (href: string) => mockReplace(href) },
    usePathname: () => "/failed-device-operations",
    Stack: Object.assign(({ children }: PropsWithChildren) => children, {
        Screen: ({ name, options }: { name: string; options: { headerLeft?: () => ReactNode; headerRight: () => ReactNode } }) => {
            return name === "failed-device-operations" ? <>{options.headerLeft?.()}{options.headerRight()}</> : null;
        }
    })
}));

jest.mock("../../src/components/app-context-provider", () => ({
    __esModule: true, default: ({ children }: PropsWithChildren) => children
}));

jest.mock("../../src/components/operations-provider", () => ({
    __esModule: true, default: ({ children }: PropsWithChildren) => children
}));

jest.mock("../../src/components/user-menu", () => {
    const { Text } = jest.requireActual("react-native");
    return { __esModule: true, default: () => <Text>Menú de usuario</Text> };
});

it("replaces the failed operations route with the tabs from the header and hardware back", async () => {
    const back = jest.spyOn(BackHandler, "addEventListener").mockReturnValue({ remove: jest.fn() });
    try {
        const { getByRole, getByText } = await render(<RootLayout />);

        expect(getByText("Menú de usuario")).toBeTruthy();
        await fireEvent.press(getByRole("button", { name: "Volver a dispositivos" }));
        const [event, handler] = back.mock.calls[0];
        expect(event).toBe("hardwareBackPress");
        expect(handler({ type: event, timeStamp: 0 })).toBe(true);
        expect(mockReplace.mock.calls).toEqual([["/tab-nav-screens"], ["/tab-nav-screens"]]);
    } finally {
        back.mockRestore();
    }
});

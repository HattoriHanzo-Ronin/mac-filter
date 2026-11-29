import AppContextProvider from "@/src/components/app-context-provider";
import OperationsProvider from "@/src/components/operations-provider";
import ThemeProvider, { useTheme } from "@/src/components/theme-provider";
import { Stack } from "expo-router";
import UserMenu from "@/src/components/user-menu";
import { ROOT_LAYOUT, ROOT_LAYOUT_STYLES } from "@/src/styles/app/style";
import { BackHandler, ToastAndroid, View } from "react-native";
import { useEffect, useRef } from "react";

export default function RootLayout() {
    return (
        <ThemeProvider>
            <AppContextProvider>
                <OperationsProvider>
                    <ThemedRootLayout />
                </OperationsProvider>
            </AppContextProvider>
        </ThemeProvider>
    );
}

function ThemedRootLayout() {
    const lastTouch = useRef(0);
    const { mode } = useTheme();
    const { header, headerTint } = ROOT_LAYOUT_STYLES[mode];
    const defaultScreenOptions = {
        headerTitle: "",
        headerShadowVisible: false,
        headerStyle: header,
        headerTintColor: headerTint.color,
        headerTitleStyle: headerTint,
        statusBarStyle: mode === "dark" ? ("light" as const) : ("dark" as const),
        statusBarBackgroundColor: header.backgroundColor,
        headerRight: () => <UserMenu />
    };
    const screens = [
        { name: "index", options: { headerShown: false } },
        { name: "tab-nav-screens", options: { headerBackVisible: false } },
        { name: "mac-filter" },
        { name: "access-router" }
    ];

    useEffect(() => {
        const sub = BackHandler.addEventListener("hardwareBackPress", () => {
            const now = Date.now();
            if (lastTouch.current && now - lastTouch.current < 1000) {
                BackHandler.exitApp();
                return true;
            }

            lastTouch.current = now;
            ToastAndroid.show("Presiona otra vez para salir", ToastAndroid.SHORT);
            return true;
        });

        return () => sub.remove();
    }, []);

    return (
        <View style={ROOT_LAYOUT.screen}>
            <Stack>
                {screens.map(({ name, options }) => {
                    return (
                        <Stack.Screen
                            key={name}
                            name={name}
                            options={{ ...defaultScreenOptions, ...options }}
                        />
                    );
                })}
            </Stack>
        </View>
    );
}

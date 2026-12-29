import AppContextProvider from "@/src/components/app-context-provider";
import OperationsProvider from "@/src/components/operations-provider";
import ThemeProvider, { useTheme } from "@/src/components/theme-provider";
import { router, Stack, usePathname } from "expo-router";
import UserMenu from "@/src/components/user-menu";
import { ROOT_LAYOUT, ROOT_LAYOUT_STYLES } from "@/src/styles/app/style";
import { BackHandler, Pressable, ToastAndroid, View } from "react-native";
import { useEffect, useRef } from "react";
import Svg, { Path } from "react-native-svg";

function returnToDeviceTabs(): void {
    router.replace("/tab-nav-screens");
}

function ThemedRootLayout() {
    const lastTouch = useRef(0);
    const isFailedOperations = usePathname() === "/failed-device-operations";
    const { mode } = useTheme();
    const { screen, backButton } = ROOT_LAYOUT;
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
        { name: "access-router" },
        {
            name: "failed-device-operations",
            options: {
                headerTitle: "Operaciones fallidas",
                headerBackVisible: false,
                gestureEnabled: false,
                headerLeft: () => {
                    return (
                        <Pressable accessibilityLabel="Volver a dispositivos" accessibilityRole="button" hitSlop={10} onPress={returnToDeviceTabs} style={backButton}>
                            <Svg width={25} height={25} viewBox="0 0 24 24">
                                <Path d="M19 12H5m7-7-7 7 7 7" fill="none" stroke={headerTint.color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                            </Svg>
                        </Pressable>
                    );
                }
            }
        }
    ];

    useEffect(() => {
        const sub = BackHandler.addEventListener("hardwareBackPress", () => {
            if (isFailedOperations) {
                lastTouch.current = 0;
                returnToDeviceTabs();
                return true;
            }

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
    }, [isFailedOperations]);

    return (
        <View style={screen}>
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

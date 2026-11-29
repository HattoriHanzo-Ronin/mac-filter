import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { ACCESS_ROUTER, ACCESS_ROUTER_PALETTE, ACCESS_ROUTER_STYLES } from "@/src/styles/app/style";
import ScreenBackground from "@/src/components/screen-background";
import { useTheme } from "@/src/components/theme-provider";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAppContext } from "../components/app-context-provider";
import { useOperationContext } from "../components/operations-provider";
import type { RouterCpanelNavigationAction } from "../types/router-cpanel";

export default function AccessRouter() {
    const { lastDevice } = useAppContext();
    const { executeApiRequest } = useOperationContext();
    const { mode } = useTheme();
    const theme = ACCESS_ROUTER_STYLES[mode];
    const { icon } = ACCESS_ROUTER_PALETTE[mode];
    const sessionId = useRef<string | null>(null);
    const [url, setUrl] = useState<string | null>(null);
    const routerId = lastDevice?.type === "ROUTER" ? lastDevice.id : undefined;

    const navigate = useCallback(async (action: RouterCpanelNavigationAction): Promise<void> => {
        const currentSessionId = sessionId.current;
        if (currentSessionId) {
            const result = await executeApiRequest((apiClient) => apiClient.navigateRouterCpanelSession(currentSessionId, action));
            if (!result.success) {
                router.replace("/");
            }
        }
    }, [executeApiRequest]);

    useEffect(() => {
        if (!routerId) {
            return undefined;
        }

        let isActive = true;
        async function createSession(id: string): Promise<void> {
            const result = await executeApiRequest((apiClient) => apiClient.createRouterCpanelSession(id, mode));
            if (!result.success) {
                router.replace("/");
                return;
            }

            const { id: newSessionId, url } = result.data;
            if (!isActive) {
                void executeApiRequest((apiClient) => apiClient.closeRouterCpanelSession(newSessionId), true);
                return;
            }

            sessionId.current = newSessionId;
            setUrl(url);
        }

        void createSession(routerId);
        return () => {
            isActive = false;
            const currentSessionId = sessionId.current;
            sessionId.current = null;
            if (currentSessionId) {
                void executeApiRequest((apiClient) => apiClient.closeRouterCpanelSession(currentSessionId), true);
            }
        };
    }, [executeApiRequest, mode, routerId]);

    if (!routerId) {
        return <Redirect href="/tab-nav-screens" />;
    }

    const { screen, webViewContainer, actions, action: baseAction } = ACCESS_ROUTER;

    return (
        <ScreenBackground>
            <SafeAreaView edges={["bottom", "left", "right"]} style={[screen, theme.screen]}>
                <View style={[webViewContainer, theme.webViewContainer]}>
                    {url && <WebView domStorageEnabled javaScriptEnabled source={{ uri: url }} />}
                </View>
                <View style={actions}>
                    <Pressable accessibilityLabel="Volver en el panel" disabled={!url} hitSlop={8} style={baseAction} onPress={() => void navigate("back")}>
                        <Ionicons color={icon} name="arrow-back-outline" size={22} />
                    </Pressable>
                    <Pressable accessibilityLabel="Recargar panel" disabled={!url} hitSlop={8} style={baseAction} onPress={() => void navigate("reload")}>
                        <Ionicons color={icon} name="refresh-outline" size={22} />
                    </Pressable>
                </View>
            </SafeAreaView>
        </ScreenBackground>
    );
}

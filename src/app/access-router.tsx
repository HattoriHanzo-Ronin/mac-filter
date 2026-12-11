import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import { ACCESS_ROUTER, ACCESS_ROUTER_PALETTE, ACCESS_ROUTER_STYLES } from "@/src/styles/app/style";
import CustomButton from "../components/custom-button";
import ScreenBackground from "@/src/components/screen-background";
import { useTheme } from "@/src/components/theme-provider";
import { useEffect, useRef, useState } from "react";
import { useAppContext } from "../components/app-context-provider";
import { useOperationContext } from "../components/operations-provider";
import type { RouterCpanelNavigationAction } from "../types/router-cpanel";

export default function AccessRouter() {
    const { isAuthenticated, lastDevice } = useAppContext();
    const { executeApiRequest } = useOperationContext();
    const { mode } = useTheme();
    const theme = ACCESS_ROUTER_STYLES[mode];
    const { icon } = ACCESS_ROUTER_PALETTE[mode];
    const sessionId = useRef<string | null>(null);
    const [url, setUrl] = useState<string | null>(null);
    const [canRetry, setCanRetry] = useState<boolean>(false);
    const [sessionAttempt, setSessionAttempt] = useState<number>(0);
    const routerId = lastDevice?.type === "ROUTER" ? lastDevice.id : undefined;

    async function navigate(action: RouterCpanelNavigationAction): Promise<void> {
        const currentSessionId = sessionId.current;
        if (!currentSessionId || canRetry) {
            return;
        }

        const result = await executeApiRequest((apiClient) => apiClient.navigateRouterCpanelSession(currentSessionId, action));
        if (!result.success && currentSessionId === sessionId.current) {
            setUrl(null);
            setCanRetry(true);
        }
    }

    useEffect(() => {
        if (!isAuthenticated || !routerId) {
            return undefined;
        }

        let isActive = true;
        async function createSession(id: string): Promise<void> {
            const result = await executeApiRequest((apiClient) => apiClient.createRouterCpanelSession(id, mode));
            if (!result.success) {
                if (isActive) {
                    setUrl(null);
                    setCanRetry(true);
                }

                return;
            }

            const { id: newSessionId, url } = result.data;
            if (!isActive) {
                void executeApiRequest((apiClient) => apiClient.closeRouterCpanelSession(newSessionId), true);
                return;
            }

            sessionId.current = newSessionId;
            setUrl(url);
            setCanRetry(false);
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
    }, [executeApiRequest, isAuthenticated, mode, routerId, sessionAttempt]);

    if (!isAuthenticated) {
        return <Redirect href="/" />;
    }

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
                {canRetry && (
                    <CustomButton label="Reintentar" onPress={() => {
                        setCanRetry(false);
                        setSessionAttempt(attempt => attempt + 1);
                    }} />
                )}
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

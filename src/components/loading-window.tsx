import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Text, View } from "react-native";
import { useAppContext } from "./app-context-provider";
import { LOADING_WINDOW, LOADING_WINDOW_STYLES } from "@/src/styles/components/style";
import { useTheme } from "./theme-provider";

const DISPLAY_DELAY_MS = 1500;

export default function LoadingWindow() {
    const { isLoading, loadingStartedAt } = useAppContext();
    const [visibleForStart, setVisibleForStart] = useState<number | null>(null);
    const { mode } = useTheme();
    const theme = LOADING_WINDOW_STYLES[mode];

    useEffect(() => {
        if (!isLoading || loadingStartedAt === null) {
            return undefined;
        }

        const remainingDelay = Math.max(0, DISPLAY_DELAY_MS - (Date.now() - loadingStartedAt));
        const timeout = setTimeout(() => setVisibleForStart(loadingStartedAt), remainingDelay);
        return () => clearTimeout(timeout);
    }, [isLoading, loadingStartedAt]);

    const { backdrop, window, text } = LOADING_WINDOW;

    return (
        <Modal
            animationType="fade"
            onRequestClose={() => undefined}
            statusBarTranslucent
            transparent
            visible={isLoading && visibleForStart === loadingStartedAt}
        >
            <View style={[backdrop, theme.backdrop]}>
                <View style={[window, theme.window]}>
                    <ActivityIndicator color={theme.indicator.color} size="large" />
                    <Text style={[text, theme.text]}>Procesando…</Text>
                </View>
            </View>
        </Modal>
    );
}

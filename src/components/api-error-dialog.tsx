import { Modal, ScrollView, Text, View } from "react-native";
import { API_ERROR_DIALOG, LOADING_WINDOW, LOADING_WINDOW_STYLES } from "@/src/styles/components/style";
import type { ApiError } from "../types/api-error";
import UiUtils from "../utils/ui-utils";
import CustomButton from "./custom-button";
import { useTheme } from "./theme-provider";

type ApiErrorDialogProps = { error: ApiError; onClose: () => void };

export default function ApiErrorDialog(props: ApiErrorDialogProps) {
    const { error, onClose } = props;
    const { mode } = useTheme();
    const theme = LOADING_WINDOW_STYLES[mode];
    const { backdrop, window } = LOADING_WINDOW;
    const { window: dialogWindow, scroll, message } = API_ERROR_DIALOG;

    return (
        <Modal animationType="fade" onRequestClose={onClose} statusBarTranslucent transparent visible>
            <View style={[backdrop, theme.backdrop]}>
                <View accessibilityViewIsModal style={[window, theme.window, dialogWindow]}>
                    <ScrollView style={scroll}>
                        <Text selectable style={[message, theme.text]}>{UiUtils.formatApiError(error)}</Text>
                    </ScrollView>
                    <CustomButton label="Aceptar" onPress={onClose} />
                </View>
            </View>
        </Modal>
    );
}

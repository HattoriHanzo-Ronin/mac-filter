import { StyleSheet } from "react-native";
import { DARK_THEME, LIGHT_THEME, type ThemeColors } from "../style";

const FAILED_DEVICE_OPERATIONS = StyleSheet.create({
    screen: { flex: 1 },
    list: { flexGrow: 1, padding: 18, gap: 14 },
    card: { padding: 16, gap: 8, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12 },
    title: { fontSize: 17, fontWeight: "600" },
    details: { fontSize: 15 },
    item: { gap: 5, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
    resolveButton: { width: "80%", alignSelf: "center", marginTop: 8 },
    footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingVertical: 6 },
    button: { flex: 1 },
    empty: { flex: 1, justifyContent: "center", gap: 16 },
    emptyText: { textAlign: "center", fontSize: 16 }
});

const FAILED_DEVICE_OPERATIONS_STYLES = {
    dark: createFailedDeviceOperationsStyles(DARK_THEME),
    light: createFailedDeviceOperationsStyles(LIGHT_THEME)
};

function createFailedDeviceOperationsStyles({ surface, border, text, textMuted }: ThemeColors) {
    return StyleSheet.create({
        card: { backgroundColor: surface, borderColor: border },
        item: { borderColor: border },
        text: { color: text },
        secondaryText: { color: textMuted }
    });
}

export { FAILED_DEVICE_OPERATIONS, FAILED_DEVICE_OPERATIONS_STYLES };

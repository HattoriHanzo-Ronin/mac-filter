import { StyleSheet } from "react-native";
import { COMMONS, DARK_THEME, LIGHT_THEME, type ThemeColors, type ThemeMode } from "@/src/styles/style";

const SCREEN_BACKGROUND = StyleSheet.create({
    container: { flex: 1 },
    image: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" }
});

const SCREEN_BACKGROUND_STYLES = {
    dark: createScreenBackgroundStyles(DARK_THEME, "dark"),
    light: createScreenBackgroundStyles(LIGHT_THEME, "light")
};

const DEVICE_FORM = StyleSheet.create({
    screen: { flex: 1 },
    form: { paddingHorizontal: 22, paddingTop: "15%", paddingBottom: 40, gap: 14 },
    label: { ...COMMONS.label, fontSize: 17 },
    connectionTypeLabel: { width: "32%", lineHeight: 21 },
    connectionTypeValue: { flex: 1 },
    connectionMacLabel: { width: 48, paddingTop: 14 },
    connectionMacValue: { flex: 1, gap: 6 },
    input: { minHeight: 50, borderWidth: 1, borderRadius: 9, paddingHorizontal: 12, fontSize: 17 },
    passwordInput: { minHeight: 50, borderWidth: 1, borderRadius: 9, paddingHorizontal: 12 },
    passwordTextInput: { fontSize: 17 },
    pickerContainer: { minHeight: 50, justifyContent: "center", borderWidth: 1, borderRadius: 9 },
    connectionsTitle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    addRowButton: { flexDirection: "row", alignItems: "center", alignSelf: "center", gap: 7, padding: 8 },
    addRowText: { fontSize: 16, fontWeight: "600" },
    removeButton: { position: "absolute", top: 28, right: 0, width: 36, height: 36, justifyContent: "center", alignItems: "center" },
    connection: { position: "relative", width: "100%", gap: 12, paddingVertical: 14 },
    connectionType: { width: "100%", flexDirection: "row", alignItems: "center", gap: 6, paddingRight: 42 },
    connectionMac: { width: "100%", flexDirection: "row", alignItems: "flex-start", gap: 10 },
    error: COMMONS.error
});

const DEVICE_FORM_DYNAMIC = {
    form: (safeBottom: number) => ({ paddingBottom: safeBottom + 72 })
};

const DEVICE_FORM_STYLES = {
    dark: createDeviceFormStyles(DARK_THEME, "dark"),
    light: createDeviceFormStyles(LIGHT_THEME, "light")
};

const DEVICE_FORM_PALETTE = {
    light: { icon: "#4e43c2", picker: "#30266f", switchThumb: LIGHT_THEME.accent, switchTrack: { false: "#777", true: LIGHT_THEME.accent }, remove: "#a65f65" },
    dark: { icon: "#65b79f", picker: "#f1f3f4", switchThumb: DARK_THEME.accent, switchTrack: { false: "#777", true: DARK_THEME.accent }, remove: "#c47a7e" }
};

const LOADING_WINDOW = StyleSheet.create({
    backdrop: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
    window: { minWidth: 180, alignItems: "center", gap: 16, paddingHorizontal: 28, paddingVertical: 24, borderWidth: 1, borderRadius: 14, elevation: 8, shadowColor: "black", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.22, shadowRadius: 8 },
    text: { fontSize: 17, fontWeight: "600" }
});

const LOADING_WINDOW_STYLES = {
    dark: createLoadingWindowStyles(DARK_THEME, "dark"),
    light: createLoadingWindowStyles(LIGHT_THEME, "light")
};

const API_ERROR_DIALOG = StyleSheet.create({
    window: { width: "100%", maxWidth: 480, maxHeight: "80%" },
    scroll: { alignSelf: "stretch", flexGrow: 0 },
    message: { fontSize: 16, lineHeight: 23 }
});

const PASSWORD_INPUT = StyleSheet.create({
    container: { flexDirection: "row", alignItems: "center", gap: 12 },
    input: { flex: 1 }
});

const FORM_FIELD = StyleSheet.create({
    field: {
        gap: 6
    },
    horizontal: {
        minHeight: 50,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between"
    },
    label: COMMONS.label
});

const VALIDATION_MESSAGES = StyleSheet.create({
    error: COMMONS.error
});

const COMMON_COMPONENTS = StyleSheet.create({
    pickerContainer: { minHeight: 50, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 14, borderWidth: 1, borderRadius: 9 },
    picker: { flex: 1, fontSize: 17 },
    pickerItem: { flex: 1, fontSize: 17 },
    pickerBackdrop: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: "rgba(0, 0, 0, 0.55)" },
    pickerDialog: { maxHeight: "70%", overflow: "hidden", borderWidth: 1, borderRadius: 12 },
    pickerOption: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
    pickerOptionPressed: { opacity: 0.72 },
    search: { flexDirection: "row", gap: 10 },
    searchInput: { flex: 1, minHeight: 52, borderWidth: 1, borderRadius: 9, paddingHorizontal: 14, fontSize: 17 },
    searchButton: { width: 100 }
});

const COMMON_COMPONENT_STYLES = {
    dark: createCommonComponentStyles(DARK_THEME, "dark"),
    light: createCommonComponentStyles(LIGHT_THEME, "light")
};

const COMMON_COMPONENTS_PALETTE = {
    light: { placeholder: "#77718d", picker: "#30266f" },
    dark: { placeholder: "#8e959a", picker: "#f1f3f4" }
};

const CUSTOM_BUTTON = StyleSheet.create({
    pressable: {
        width: "100%"
    },
    background: {
        width: "100%",
        minHeight: 52,
        justifyContent: "center",
        alignItems: "center",
        borderRadius: 12,
        backgroundColor: "#2f8f75"
    },
    label: {
        color: "white",
        textAlign: "center",
        fontSize: 17,
        fontWeight: "600"
    },
    disabled: {
        opacity: 0.55
    },
    pressed: {
        opacity: 0.82
    }
});

function createScreenBackgroundStyles(theme: ThemeColors, mode: ThemeMode) {
    return StyleSheet.create({
        container: { backgroundColor: theme.background },
        image: { opacity: mode === "dark" ? 0.22 : 0.14 }
    });
}

function createDeviceFormStyles(theme: ThemeColors, mode: ThemeMode) {
    const isDark = mode === "dark";
    return StyleSheet.create({
        screen: { backgroundColor: isDark ? "rgba(7, 9, 10, 0.84)" : "rgba(251, 249, 255, 0.82)" },
        label: { color: isDark ? theme.textMuted : theme.text },
        passwordTextInput: { color: isDark ? theme.text : "#27205f" },
        input: { color: isDark ? theme.text : "#27205f", borderColor: isDark ? "#293036" : theme.border, backgroundColor: theme.surfaceMuted },
        pickerContainer: { borderColor: isDark ? "#293036" : theme.border, backgroundColor: theme.surfaceMuted },
        connectionSeparator: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: isDark ? "rgba(101, 183, 159, 0.3)" : "rgba(78, 67, 194, 0.3)" },
        accentText: { color: isDark ? "#65b79f" : "#4e43c2" },
        primaryButton: { backgroundColor: theme.accent }
    });
}

function createLoadingWindowStyles(theme: ThemeColors, mode: ThemeMode) {
    const isDark = mode === "dark";
    return StyleSheet.create({
        backdrop: { backgroundColor: isDark ? "rgba(0, 0, 0, 0.24)" : "rgba(25, 20, 50, 0.14)" },
        window: { borderColor: theme.border, backgroundColor: isDark ? theme.surface : theme.background },
        text: { color: theme.text },
        indicator: { color: isDark ? "#65b79f" : theme.accent }
    });
}

function createCommonComponentStyles(theme: ThemeColors, mode: ThemeMode) {
    const isDark = mode === "dark";
    return StyleSheet.create({
        pickerContainer: { borderColor: theme.border, backgroundColor: theme.surfaceMuted },
        pickerDialog: { borderColor: theme.border, backgroundColor: isDark ? "#111416" : theme.background },
        pickerOption: { borderBottomColor: isDark ? "#30373d" : "#ded9ed" },
        selectedPickerOption: { backgroundColor: theme.accentMuted },
        picker: { color: theme.text },
        searchInput: { color: isDark ? theme.text : "#27205f", borderColor: theme.border, backgroundColor: isDark ? theme.surface : theme.surfaceMuted }
    });
}

export {
    SCREEN_BACKGROUND,
    SCREEN_BACKGROUND_STYLES,
    DEVICE_FORM,
    DEVICE_FORM_DYNAMIC,
    DEVICE_FORM_STYLES,
    DEVICE_FORM_PALETTE,
    LOADING_WINDOW,
    LOADING_WINDOW_STYLES,
    API_ERROR_DIALOG,
    PASSWORD_INPUT,
    FORM_FIELD,
    VALIDATION_MESSAGES,
    COMMON_COMPONENTS,
    COMMON_COMPONENT_STYLES,
    COMMON_COMPONENTS_PALETTE,
    CUSTOM_BUTTON
};

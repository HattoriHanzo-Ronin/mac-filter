import { createContext, type PropsWithChildren, useContext } from "react";
import { useColorScheme } from "react-native";
import { DARK_THEME, LIGHT_THEME, type ThemeColors, type ThemeMode } from "@/src/styles/style";

interface ThemeContextValue {
    mode: ThemeMode;
    theme: ThemeColors;
}

const ThemeContext = createContext<ThemeContextValue>({ mode: "dark", theme: DARK_THEME });

export default function ThemeProvider(props: PropsWithChildren) {
    const mode: ThemeMode = useColorScheme() === "light" ? "light" : "dark";
    const value: ThemeContextValue = { mode, theme: mode === "dark" ? DARK_THEME : LIGHT_THEME };

    return <ThemeContext.Provider value={value}>{props.children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
    return useContext(ThemeContext);
}

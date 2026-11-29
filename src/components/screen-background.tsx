import type { PropsWithChildren } from "react";
import { ImageBackground } from "react-native";
import { SCREEN_BACKGROUND, SCREEN_BACKGROUND_STYLES } from "@/src/styles/components/style";
import { useTheme } from "./theme-provider";

export default function ScreenBackground(props: PropsWithChildren) {
    const { mode } = useTheme();
    const theme = SCREEN_BACKGROUND_STYLES[mode];

    return (
        <ImageBackground
            imageStyle={theme.image}
            resizeMode="cover"
            source={require("@/assets/images/background.jpg")}
            style={[SCREEN_BACKGROUND.container, theme.container]}
        >
            {props.children}
        </ImageBackground>
    );
}

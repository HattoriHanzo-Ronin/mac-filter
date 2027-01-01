import type { PropsWithChildren } from "react";
import { Image, View } from "react-native";
import { SCREEN_BACKGROUND, SCREEN_BACKGROUND_STYLES } from "@/src/styles/components/style";
import { useTheme } from "./theme-provider";

export default function ScreenBackground(props: PropsWithChildren) {
    const { mode } = useTheme();
    const theme = SCREEN_BACKGROUND_STYLES[mode];
    const { container, image } = SCREEN_BACKGROUND;

    return (
        <View style={[container, theme.container]}>
            <Image
                accessible={false}
                pointerEvents="none"
                resizeMode="cover"
                source={require("@/assets/images/background.jpg")}
                style={[image, theme.image]}
            />
            {props.children}
        </View>
    );
}

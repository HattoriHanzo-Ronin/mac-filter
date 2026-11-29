import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { CUSTOM_BUTTON } from "@/src/styles/components/style";
import type { CustomButtonProps } from "../types/ui";

export default function CustomButton(props: CustomButtonProps) {
    const { label, onPress, disabled = false, loading = false, style, buttonStyle, textStyle } = props;
    const isDisabled = disabled || loading;
    const { pressable, disabled: baseDisabled, pressed: basePressed, background, label: baseLabel } = CUSTOM_BUTTON;

    return (
        <Pressable
            accessibilityRole="button"
            disabled={isDisabled}
            onPress={onPress}
            style={({ pressed }) => {
                return [
                    pressable,
                    style,
                    isDisabled && baseDisabled,
                    pressed && basePressed
                ];
            }}
        >
            <View style={[background, buttonStyle]}>
                {loading ? (
                    <ActivityIndicator color="white" />
                ) : (
                    <Text style={[baseLabel, textStyle]}>{label}</Text>
                )}
            </View>
        </Pressable>
    );
}

import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { type GestureResponderEvent, ImageBackground, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import CustomButton from "../components/custom-button";
import FormField from "../components/form-field";
import FormTextInput from "../components/form-text-input";
import { FormPasswordInput } from "../components/password-input";
import { useAppContext } from "../components/app-context-provider";
import { useOperationContext } from "../components/operations-provider";
import { useTheme } from "../components/theme-provider";
import { LOGIN, LOGIN_PALETTE, LOGIN_STYLES } from "@/src/styles/app/style";
import type { LoginRequest } from "../types/auth";
import type { ValidationErrors } from "../types/ui";
import UiUtils from "../utils/ui-utils";

const DEFAULT_VALUES: LoginRequest = { username: "", password: "" };

export default function Index() {
    const { isAuthenticated, isLoading } = useAppContext();
    const { authUtils, loadingUtils } = useOperationContext();
    const { mode } = useTheme();
    const theme = LOGIN_STYLES[mode];
    const palette = LOGIN_PALETTE[mode];
    const [validationErrors, setValidationErrors] = useState<ValidationErrors<LoginRequest>>({});
    const {
        control,
        handleSubmit,
        formState: { isSubmitting }
    } = useForm<LoginRequest>({ defaultValues: DEFAULT_VALUES, mode: "onChange" });
    const isSubmitDisabled = isLoading || isSubmitting;

    async function submitLogin({ username, password }: LoginRequest): Promise<void> {
        const validationDetails = await loadingUtils.run(() => authUtils.login({ username: username.trim(), password }));
        setValidationErrors(validationDetails ? UiUtils.mapValidationErrors<LoginRequest>(validationDetails) : {});
    }

    useEffect(() => {
        void loadingUtils.run(() => authUtils.restoreSession());
    }, [authUtils, loadingUtils]);

    if (isAuthenticated) {
        return <Redirect href="/tab-nav-screens" />;
    }

    const { background, safeArea, form, inputContainer, input } = LOGIN;

    return (
        <ImageBackground
            imageStyle={theme.backgroundImage}
            resizeMode="cover"
            source={require("@/assets/images/background.jpg")}
            style={[background, theme.background]}
        >
            <SafeAreaView style={safeArea}>
                <View style={form}>
                    <FormField label="Usuario" labelStyle={theme.label} errors={validationErrors.username}>
                        <View style={[inputContainer, theme.inputContainer]}>
                            <Ionicons color={palette.icon} name="person-outline" size={20} />
                            <FormTextInput
                                accessibilityLabel="Usuario"
                                autoCapitalize="none"
                                autoComplete="username"
                                control={control}
                                editable={!isLoading}
                                name="username"
                                onValueChange={() => UiUtils.clearValidationError(setValidationErrors, "username")}
                                placeholder=""
                                placeholderTextColor={palette.placeholder}
                                style={[input, theme.input]}
                            />
                        </View>
                    </FormField>
                    <FormField label="Contraseña" labelStyle={theme.label} errors={validationErrors.password}>
                        <FormPasswordInput
                            accessibilityLabel="Contraseña"
                            autoCapitalize="none"
                            autoComplete="password"
                            containerStyle={[inputContainer, theme.inputContainer]}
                            control={control}
                            editable={!isLoading}
                            iconColor={palette.icon}
                            inputStyle={[input, theme.input]}
                            leftIcon="lock-closed-outline"
                            name="password"
                            onSubmitEditing={() => void handleSubmit(submitLogin)()}
                            onValueChange={() => UiUtils.clearValidationError(setValidationErrors, "password")}
                            placeholder=""
                            placeholderTextColor={palette.placeholder}
                        />
                    </FormField>
                    <CustomButton
                        buttonStyle={theme.button}
                        disabled={isSubmitDisabled}
                        label="Entrar"
                        loading={isLoading || isSubmitting}
                        onPress={(event?: GestureResponderEvent) => void handleSubmit(submitLogin)(event)}
                    />
                </View>
            </SafeAreaView>
        </ImageBackground>
    );
}

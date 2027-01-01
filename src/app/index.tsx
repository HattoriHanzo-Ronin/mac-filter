import { Ionicons } from "@expo/vector-icons";
import { Redirect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Image, View } from "react-native";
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
    const { isAuthenticated } = useAppContext();
    const { authUtils } = useOperationContext();
    const { mode } = useTheme();
    const theme = LOGIN_STYLES[mode];
    const palette = LOGIN_PALETTE[mode];
    const [validationErrors, setValidationErrors] = useState<ValidationErrors<LoginRequest>>({});
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [canOpenDevices, setCanOpenDevices] = useState<boolean>(false);
    const [canRetrySession, setCanRetrySession] = useState<boolean>(false);
    const submitting = useRef<boolean>(false);
    const { control, handleSubmit } = useForm<LoginRequest>({ defaultValues: DEFAULT_VALUES, mode: "onChange" });
    const restoreSession = useCallback(function restoreSession(): Promise<void> {
        return authUtils.restoreSessionResult().then((result) => {
            if (result.success) {
                setCanOpenDevices(true);
            }

            const code = result.success ? undefined : result.error?.code;
            setCanRetrySession(code === "NETWORK_ERROR" || code === "INVALID_API_RESPONSE" || code === "AUTH_STORAGE_ERROR");
        });
    }, [authUtils]);

    async function submitLogin({ username, password }: LoginRequest): Promise<void> {
        if (submitting.current) {
            return;
        }

        submitting.current = true;
        setIsSubmitting(true);
        try {
            const result = await authUtils.loginResult({ username: username.trim(), password });
            if (result.success) {
                setCanOpenDevices(true);
            }

            const details = result.success ? undefined : result.details;
            setValidationErrors(details ? UiUtils.mapValidationErrors<LoginRequest>(details) : {});
        } finally {
            submitting.current = false;
            setIsSubmitting(false);
        }
    }

    useEffect(() => {
        void restoreSession();
    }, [restoreSession]);

    if (isAuthenticated && canOpenDevices && !isSubmitting) {
        return <Redirect href="/tab-nav-screens" />;
    }

    const { background, backgroundImage, safeArea, form, inputContainer, input } = LOGIN;

    return (
        <View style={[background, theme.background]}>
            <Image
                accessible={false}
                pointerEvents="none"
                resizeMode="cover"
                source={require("@/assets/images/background.jpg")}
                style={[backgroundImage, theme.backgroundImage]}
            />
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
                                editable={!isSubmitting}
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
                            editable={!isSubmitting}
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
                        disabled={isSubmitting}
                        label="Entrar"
                        loading={isSubmitting}
                        onPress={() => void handleSubmit(submitLogin)()}
                    />
                    {canRetrySession && (
                        <CustomButton
                            buttonStyle={theme.button}
                            disabled={isSubmitting}
                            label="Reintentar sesión guardada"
                            onPress={() => {
                                setCanRetrySession(false);
                                void restoreSession();
                            }}
                        />
                    )}
                </View>
            </SafeAreaView>
        </View>
    );
}

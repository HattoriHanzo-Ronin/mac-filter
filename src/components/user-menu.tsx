import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { USER_MENU, USER_MENU_PALETTE, USER_MENU_STYLES } from "@/src/styles/app/style";
import { Dispatch, SetStateAction, useState } from "react";
import { Modal, Pressable, Text, TextInput, View } from "react-native";
import { useAppContext } from "@/src/components/app-context-provider";
import { useOperationContext } from "@/src/components/operations-provider";
import { useTheme } from "@/src/components/theme-provider";
import PasswordInput from "@/src/components/password-input";
import ValidationMessages from "@/src/components/validation-messages";
import type { ValidationErrors } from "@/src/types/ui";
import type { DialogProps, UpdatePasswordRequest, UpdateUsernameRequest, UserMenuSectionProps } from "@/src/types/users";
import UiUtils from "@/src/utils/ui-utils";

function closeDialog(setIsVisible: Dispatch<SetStateAction<boolean>>, onClose: () => void): void {
    setIsVisible(false);
    onClose();
}

export function Dialog(props: DialogProps) {
    const { children, visible, onCancel, onAccept } = props;
    const { mode } = useTheme();
    const theme = USER_MENU_STYLES[mode];
    const { dialogBackdrop, dialog, dialogActions, dialogButton, cancelButtonText, acceptButton, acceptButtonText } = USER_MENU;

    return (
        <Modal animationType="fade" transparent visible={visible} onRequestClose={onCancel}>
            <View style={dialogBackdrop}>
                <View style={[dialog, theme.dialog]}>
                    {children}
                    <View style={dialogActions}>
                        <Pressable style={[dialogButton, theme.cancelButton]} onPress={onCancel}>
                            <Text style={[cancelButtonText, theme.cancelButtonText]}>Cancelar</Text>
                        </Pressable>
                        <Pressable style={[dialogButton, acceptButton]} onPress={onAccept}>
                            <Text style={acceptButtonText}>Aceptar</Text>
                        </Pressable>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

function ChangeUsernameMenu(props: UserMenuSectionProps) {
    const { onClose } = props;
    const { user, setUser } = useAppContext();
    const { executeApiRequest } = useOperationContext();
    const [isVisible, setIsVisible] = useState<boolean>(false);
    const [newUsername, setNewUsername] = useState<string>("");
    const [validationErrors, setValidationErrors] = useState<ValidationErrors<UpdateUsernameRequest>>({});
    const { mode } = useTheme();
    const theme = USER_MENU_STYLES[mode];

    async function changeUsername(): Promise<void> {
        const result = await executeApiRequest((apiClient) => apiClient.updateUsername({ id: user?.id ?? "", username: newUsername.trim() }), { showValidationError: false });
        if (result.success) {
            const { username } = result.data;
            setValidationErrors({});
            setIsVisible(false);
            onClose();
            setUser((user) => (user ? { ...user, username } : null));
            return;
        }

        setValidationErrors(
            result.error.details ? UiUtils.mapValidationErrors<UpdateUsernameRequest>(result.error.details) : {}
        );
    }

    const { option, optionText, textInput } = USER_MENU;

    return (
        <>
            <Pressable style={[option, theme.option]} onPress={() => setIsVisible(true)}>
                <Text style={[optionText, theme.optionText]}>Cambiar nombre de usuario</Text>
            </Pressable>
            <Dialog visible={isVisible} onCancel={() => closeDialog(setIsVisible, onClose)} onAccept={() => void changeUsername()}>
                <Text style={theme.dialogLabel}>Nuevo nombre de usuario:</Text>
                <TextInput
                    accessibilityLabel="Nuevo nombre de usuario"
                    autoCapitalize="none"
                    style={[textInput, theme.textInput]}
                    value={newUsername}
                    onChangeText={(value) => {
                        setNewUsername(value);
                        setValidationErrors((errors) => UiUtils.removeValidationError(errors, "username"));
                    }}
                />
                <ValidationMessages errors={validationErrors.username} />
            </Dialog>
        </>
    );
}

function ChangePasswordMenu(props: UserMenuSectionProps) {
    const { executeApiRequest, authUtils } = useOperationContext();
    const [isVisible, setIsVisible] = useState<boolean>(false);
    const [currentPassword, setCurrentPassword] = useState<string>("");
    const [newPassword, setNewPassword] = useState<string>("");
    const [validationErrors, setValidationErrors] = useState<ValidationErrors<UpdatePasswordRequest>>({});
    const { mode } = useTheme();
    const theme = USER_MENU_STYLES[mode];
    const { dialogIcon } = USER_MENU_PALETTE[mode];

    async function changePassword(): Promise<void> {
        const result = await executeApiRequest((apiClient) => apiClient.updatePassword({ currentPassword, newPassword }), { showValidationError: false });
        if (result.success) {
            setValidationErrors({});
            await authUtils.logout();
            return;
        }

        setValidationErrors(
            result.error.details ? UiUtils.mapValidationErrors<UpdatePasswordRequest>(result.error.details) : {}
        );
    }

    const { option, optionText, passwordInput, passwordTextInput } = USER_MENU;

    return (
        <>
            <Pressable style={[option, theme.option]} onPress={() => setIsVisible(true)}>
                <Text style={[optionText, theme.optionText]}>Cambiar contraseña</Text>
            </Pressable>
            <Dialog visible={isVisible} onCancel={() => closeDialog(setIsVisible, props.onClose)} onAccept={() => void changePassword()}>
                <Text style={theme.dialogLabel}>Contraseña actual:</Text>
                <PasswordInput
                    accessibilityLabel="Contraseña actual"
                    autoCapitalize="none"
                    containerStyle={[passwordInput, theme.passwordInput]}
                    iconColor={dialogIcon}
                    inputStyle={[passwordTextInput, theme.passwordTextInput]}
                    value={currentPassword}
                    onChangeText={(value) => {
                        setCurrentPassword(value);
                        setValidationErrors((errors) => UiUtils.removeValidationError(errors, "currentPassword"));
                    }}
                />
                <ValidationMessages errors={validationErrors.currentPassword} />
                <Text style={theme.dialogLabel}>Nueva contraseña:</Text>
                <PasswordInput
                    accessibilityLabel="Nueva contraseña"
                    autoCapitalize="none"
                    containerStyle={[passwordInput, theme.passwordInput]}
                    iconColor={dialogIcon}
                    inputStyle={[passwordTextInput, theme.passwordTextInput]}
                    value={newPassword}
                    onChangeText={(value) => {
                        setNewPassword(value);
                        setValidationErrors((errors) => UiUtils.removeValidationError(errors, "newPassword"));
                    }}
                />
                <ValidationMessages errors={validationErrors.newPassword} />
            </Dialog>
        </>
    );
}

export default function UserMenu() {
    const { user } = useAppContext();
    const { authUtils } = useOperationContext();
    const { mode } = useTheme();
    const { headerIcon } = USER_MENU_PALETTE[mode];
    const theme = USER_MENU_STYLES[mode];
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const { header, username, backdrop, menu, option, optionText, logoutText } = USER_MENU;

    return (
        <View style={header}>
            <Text numberOfLines={1} style={[username, theme.username]}>
                {user?.username}
            </Text>
            <Pressable accessibilityLabel="Abrir menú de usuario" hitSlop={8} onPress={() => setIsOpen(true)}>
                <Ionicons color={headerIcon} name="open-outline" size={20} />
            </Pressable>
            <Modal animationType="fade" transparent visible={isOpen} onRequestClose={() => setIsOpen(false)}>
                <Pressable style={backdrop} onPress={() => setIsOpen(false)}>
                    <View style={[menu, theme.menu]}>
                        {user?.roles.includes("NET") && (
                            <Pressable accessibilityRole="button" style={[option, theme.option]} onPress={() => {
                                setIsOpen(false);
                                router.navigate("/failed-device-operations");
                            }}>
                                <Text style={[optionText, theme.optionText]}>Operaciones fallidas</Text>
                            </Pressable>
                        )}
                        <ChangeUsernameMenu onClose={() => setIsOpen(false)} />
                        <ChangePasswordMenu onClose={() => setIsOpen(false)} />
                        <Pressable style={[option, theme.option]} onPress={() => void authUtils.logout()}>
                            <Text style={[logoutText, theme.logoutText]}>Cerrar sesión</Text>
                        </Pressable>
                    </View>
                </Pressable>
            </Modal>
        </View>
    );
}

import { Ionicons } from "@expo/vector-icons";
import { Picker } from "@react-native-picker/picker";
import {
    DEVICE_FORM,
    DEVICE_FORM_DYNAMIC,
    DEVICE_FORM_PALETTE,
    DEVICE_FORM_STYLES
} from "@/src/styles/components/style";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { type GestureResponderEvent, Pressable, ScrollView, Switch, Text, View } from "react-native";
import { useTheme } from "./theme-provider";
import { useEffect, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ConnectionType, CreateDeviceRequest, Device, DeviceType } from "../types/devices";
import type { DeviceFormProps, DeviceFormRequest, DeviceFormValues } from "../types/form";
import type { ValidationErrors } from "../types/ui";
import UiUtils from "../utils/ui-utils";
import CustomButton from "./custom-button";
import FormField from "./form-field";
import FormTextInput from "./form-text-input";
import { FormPasswordInput } from "./password-input";
import ValidationMessages from "./validation-messages";

const CONNECTION_TYPES: ConnectionType[] = ["WAN", "LAN", "WIFI"];
const DEVICE_TYPES: DeviceType[] = ["CLIENT", "ROUTER", "SERVER"];

const DEFAULT_VALUES: DeviceFormValues = {
    name: "",
    type: "CLIENT",
    connections: [],
    model: "",
    ip: "",
    ssid: "",
    wifi_pass: "",
    admin_pass: "",
    mac_filter: false
};

export default function DeviceForm(props: DeviceFormProps) {
    const { device, onSubmit } = props;
    const { mode } = useTheme();
    const safeBottom = useSafeAreaInsets().bottom;
    const theme = DEVICE_FORM_STYLES[mode];
    const { icon, picker, switchThumb, switchTrack, remove: removeIcon } = DEVICE_FORM_PALETTE[mode];
    const [validationErrors, setValidationErrors] = useState<ValidationErrors<DeviceFormValues>>({});
    const {
        control,
        handleSubmit,
        reset,
        formState: { isSubmitting }
    } = useForm<DeviceFormValues>({ defaultValues: device ? getDeviceValues(device) : DEFAULT_VALUES });
    const { fields, append, remove } = useFieldArray({ control, name: "connections" });
    const type = useWatch({ control, name: "type" });
    const connections = useWatch({ control, name: "connections" });

    async function submitForm(values: DeviceFormValues): Promise<void> {
        const errorResponse = await onSubmit(getRequest(values, device));
        if (errorResponse) {
            const { error } = errorResponse;
            setValidationErrors(error.details ? UiUtils.mapValidationErrors<DeviceFormValues>(error.details) : {});
            return;
        }

        setValidationErrors({});
        if (!device) {
            reset();
        }
    }

    function addConnection(): void {
        const connectionType = CONNECTION_TYPES.find(
            (connectionType) => !connections.some(({ ctype }) => ctype === connectionType)
        );
        if (connectionType) {
            append({ ctype: connectionType, mac: "" });
        }
    }

    useEffect(() => {
        if (device) {
            reset(getDeviceValues(device));
        }
    }, [device, reset]);

    const {
        form,
        screen,
        input,
        pickerContainer,
        passwordInput,
        passwordTextInput,
        connectionsTitle,
        label: baseLabel,
        addRowButton,
        addRowText,
        connection,
        connectionType: baseConnectionType,
        connectionTypeLabel,
        connectionTypeValue,
        connectionMac,
        connectionMacLabel,
        connectionMacValue,
        removeButton
    } = DEVICE_FORM;

    return (
        <ScrollView
            contentContainerStyle={[form, DEVICE_FORM_DYNAMIC.form(safeBottom)]}
            keyboardShouldPersistTaps="handled"
            style={[screen, theme.screen]}
        >
            <FormField labelStyle={theme.label} label={UiUtils.getDeviceLabel("name")} errors={validationErrors.name}>
                <FormTextInput
                    accessibilityLabel="Nombre"
                    control={control}
                    name="name"
                    onValueChange={() => UiUtils.clearValidationError(setValidationErrors, "name")}
                    style={[input, theme.input]}
                />
            </FormField>
            <FormField labelStyle={theme.label} label={UiUtils.getDeviceLabel("type")} errors={validationErrors.type}>
                <Controller
                    control={control}
                    name="type"
                    render={({ field: { onChange, value } }) => {
                        return (
                            <View style={[pickerContainer, theme.pickerContainer]}>
                                <Picker
                                    dropdownIconColor={picker}
                                    selectedValue={value}
                                    style={theme.input}
                                    onValueChange={(selectedType: DeviceType) => {
                                        UiUtils.clearValidationError(setValidationErrors, "type");
                                        onChange(selectedType);
                                    }}
                                >
                                    {DEVICE_TYPES.map((deviceType) => {
                                        return (
                                            <Picker.Item
                                                key={deviceType}
                                                label={UiUtils.getDeviceTypeLabel(deviceType)}
                                                value={deviceType}
                                            />
                                        );
                                    })}
                                </Picker>
                            </View>
                        );
                    }}
                />
            </FormField>
            <FormField labelStyle={theme.label} label={UiUtils.getDeviceLabel("model")} errors={validationErrors.model}>
                <FormTextInput
                    accessibilityLabel="Modelo"
                    control={control}
                    name="model"
                    onValueChange={() => UiUtils.clearValidationError(setValidationErrors, "model")}
                    style={[input, theme.input]}
                />
            </FormField>
            <FormField labelStyle={theme.label} label={UiUtils.getDeviceLabel("ip")} errors={validationErrors.ip}>
                <FormTextInput
                    accessibilityLabel="IP"
                    control={control}
                    keyboardType="numeric"
                    name="ip"
                    onValueChange={() => UiUtils.clearValidationError(setValidationErrors, "ip")}
                    style={[input, theme.input]}
                />
            </FormField>
            {type === "ROUTER" && (
                <>
                    <FormField
                        horizontal
                        labelStyle={theme.label}
                        label={UiUtils.getDeviceLabel("mac_filter")}
                        errors={validationErrors.mac_filter}
                    >
                        <Controller
                            control={control}
                            name="mac_filter"
                            render={({ field: { onChange, value } }) => {
                                return (
                                    <Switch
                                        thumbColor={switchThumb}
                                        trackColor={switchTrack}
                                        onValueChange={(enabled) => {
                                            UiUtils.clearValidationError(setValidationErrors, "mac_filter");
                                            onChange(enabled);
                                        }}
                                        value={value}
                                    />
                                );
                            }}
                        />
                    </FormField>
                    <FormField labelStyle={theme.label} label={UiUtils.getDeviceLabel("ssid")} errors={validationErrors.ssid}>
                        <FormTextInput
                            accessibilityLabel="SSID"
                            control={control}
                            name="ssid"
                            onValueChange={() => UiUtils.clearValidationError(setValidationErrors, "ssid")}
                            style={[input, theme.input]}
                        />
                    </FormField>
                    <FormField labelStyle={theme.label} label={UiUtils.getDeviceLabel("wifi_pass")} errors={validationErrors.wifi_pass}>
                        <FormPasswordInput
                            accessibilityLabel="Contraseña Wi-Fi"
                            containerStyle={[passwordInput, theme.input]}
                            control={control}
                            iconColor={icon}
                            inputStyle={[passwordTextInput, theme.passwordTextInput]}
                            name="wifi_pass"
                            onValueChange={() => UiUtils.clearValidationError(setValidationErrors, "wifi_pass")}
                        />
                    </FormField>
                    <FormField labelStyle={theme.label} label={UiUtils.getDeviceLabel("admin_pass")} errors={validationErrors.admin_pass}>
                        <FormPasswordInput
                            accessibilityLabel="Contraseña de administración"
                            containerStyle={[passwordInput, theme.input]}
                            control={control}
                            iconColor={icon}
                            inputStyle={[passwordTextInput, theme.passwordTextInput]}
                            name="admin_pass"
                            onValueChange={() => UiUtils.clearValidationError(setValidationErrors, "admin_pass")}
                        />
                    </FormField>
                </>
            )}
            <View style={connectionsTitle}>
                <Text style={[baseLabel, theme.label]}>{UiUtils.getDeviceLabel("connections")}</Text>
            </View>
            <Pressable
                disabled={connections.length === CONNECTION_TYPES.length}
                onPress={addConnection}
                style={addRowButton}
            >
                <Ionicons color={icon} name="add" size={20} />
                <Text style={[addRowText, theme.accentText]}>Añadir fila</Text>
            </Pressable>
            {fields.map(({ id }, index) => {
                const currentType = connections[index]?.ctype;
                const availableTypes = CONNECTION_TYPES.filter(
                    (connectionType) => {
                        return connectionType === currentType ||
                            !connections.some(({ ctype }) => ctype === connectionType);
                    }
                );
                return (
                    <View
                        key={id}
                        style={[
                            connection,
                            index < fields.length - 1 && theme.connectionSeparator
                        ]}
                    >
                        <View style={baseConnectionType}>
                            <Text style={[baseLabel, connectionTypeLabel, theme.label]}>
                                {UiUtils.getDeviceLabel("connection_type")}
                            </Text>
                            <Controller
                                control={control}
                                name={`connections.${index}.ctype`}
                                render={({ field: { onChange, value } }) => {
                                    return (
                                        <View style={[pickerContainer, connectionTypeValue, theme.pickerContainer]}>
                                            <Picker
                                                dropdownIconColor={picker}
                                                selectedValue={value}
                                                style={theme.input}
                                                onValueChange={onChange}
                                            >
                                                {availableTypes.map((connectionType) => {
                                                    return (
                                                        <Picker.Item
                                                            key={connectionType}
                                                            label={UiUtils.firstToUpper(connectionType)}
                                                            value={connectionType}
                                                        />
                                                    );
                                                })}
                                            </Picker>
                                        </View>
                                    );
                                }}
                            />
                        </View>
                        <View style={connectionMac}>
                            <Text style={[baseLabel, connectionMacLabel, theme.label]}>
                                {UiUtils.getDeviceLabel("mac")}
                            </Text>
                            <View style={connectionMacValue}>
                                <FormTextInput
                                    accessibilityLabel={`MAC de conexión ${index + 1}`}
                                    autoCapitalize="characters"
                                    control={control}
                                    name={`connections.${index}.mac`}
                                    onValueChange={() => UiUtils.clearValidationError(setValidationErrors, "connections")}
                                    style={[input, theme.input]}
                                    transformValue={(text) => text.replaceAll("-", ":").toUpperCase()}
                                />
                            </View>
                        </View>
                        <Pressable
                            accessibilityLabel="Eliminar conexión"
                            onPress={() => remove(index)}
                            style={removeButton}
                        >
                            <Ionicons color={removeIcon} name="trash-outline" size={20} />
                        </Pressable>
                    </View>
                );
            })}
            <ValidationMessages errors={validationErrors.connections} />
            <CustomButton
                buttonStyle={theme.primaryButton}
                disabled={isSubmitting}
                label={device ? "Guardar cambios" : "Guardar dispositivo"}
                loading={isSubmitting}
                onPress={(event?: GestureResponderEvent) => void handleSubmit(submitForm)(event)}
            />
        </ScrollView>
    );
}

function getDeviceValues(device: Device): DeviceFormValues {
    const { name, type, connections, model, ip, ssid, wifi_pass, admin_pass, mac_filter } = device;
    return {
        name, type, connections,
        model: model ?? "",
        ip: ip ?? "",
        ssid: ssid ?? "",
        wifi_pass: wifi_pass ?? "",
        admin_pass: admin_pass ?? "",
        mac_filter: mac_filter ?? false
    };
}

function getRequest(values: DeviceFormValues, device?: Device | null): DeviceFormRequest {
    const { name, type, connections, model, ip } = values;
    const request: CreateDeviceRequest = { name: name.trim(), type, connections, model: model || undefined, ip: ip || undefined };
    if (type === "ROUTER") {
        const { mac_filter, ssid, wifi_pass, admin_pass } = values;
        request.mac_filter = mac_filter;
        request.ssid = ssid.trim() || undefined;
        request.wifi_pass = wifi_pass || undefined;
        request.admin_pass = admin_pass || undefined;
    }

    return device ? { ...request, id: device.id } : request;
}

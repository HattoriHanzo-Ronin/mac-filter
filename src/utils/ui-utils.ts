import { AppState, ToastAndroid } from "react-native";
import type { Dispatch, SetStateAction } from "react";
import type { ApiError, ApiValidationErrorDetail } from "../types/api-error";
import type { Device } from "../types/devices";
import {
    DeviceDisplayProperty,
    DeviceLabelKey,
    DeviceScalarPropertyKey,
    MessageDuration,
    ValidationErrors
} from "../types/ui";

/**
 * UI utilities
 *
 * @author HattoriHanzo-Ronin
 */
export default class UiUtils {
    private static API_ERROR_LISTENER: ((error: ApiError) => void) | null = null;
    private static readonly DEVICE_TYPE_LABELS: Record<Device["type"], string> = {
        CLIENT: "Cliente",
        ROUTER: "Router",
        SERVER: "Servidor"
    };
    private static readonly DEVICE_LABELS: Record<DeviceLabelKey, string> = {
        name: "Nombre",
        type: "Tipo",
        connections: "Conexiones",
        connection_type: "Tipo de conexión",
        mac: "MAC",
        model: "Modelo",
        ip: "IP",
        ssid: "SSID",
        wifi_pass: "Contraseña Wi-Fi",
        admin_pass: "Contraseña de administración",
        mac_filter: "Filtro MAC"
    };

    /**
     * Returns a device display name
     *
     * @param name Device name
     * @param model Device model
     * @returns Device display name
     */
    static getDeviceDisplayName(name: string, model: string): string {
        return `${name} ${model !== "" ? `( ${model} )` : ""}`;
    }

    /**
     * Returns a value with its first character in uppercase
     *
     * @param value Value to transform
     * @returns Transformed value
     */
    static firstToUpper(value: string): string {
        return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
    }

    /**
     * Returns a device label
     *
     * @param key Device label key
     * @returns Device label
     */
    static getDeviceLabel(key: DeviceLabelKey): string {
        return UiUtils.DEVICE_LABELS[key];
    }

    /**
     * Returns the translated label for a device type
     *
     * @param type Device type
     * @returns Device type label
     */
    static getDeviceTypeLabel(type: Device["type"]): string {
        return UiUtils.DEVICE_TYPE_LABELS[type];
    }

    /**
     * Returns a Wi-Fi QR payload
     *
     * @param ssid Wi-Fi network name
     * @param password Wi-Fi password
     * @returns Wi-Fi QR payload
     */
    static getWifiQrPayload(ssid: string, password: string): string {
        if (password === "") {
            return `WIFI:T:nopass;S:${UiUtils.escapeWifiQrValue(ssid)};;`;
        }

        return `WIFI:T:WPA;S:${UiUtils.escapeWifiQrValue(ssid)};P:${UiUtils.escapeWifiQrValue(password)};;`;
    }

    /**
     * Displays a message
     *
     * @param message Message
     * @param duration Display duration
     */
    static showMessage(message: string, duration: MessageDuration = "LONG"): void {
        ToastAndroid.show(message, duration === "LONG" ? ToastAndroid.LONG : ToastAndroid.SHORT);
    }

    /**
     * Registers the callback that displays API errors
     *
     * @param listener Error callback
     * @returns Function that removes the callback
     */
    static addApiErrorListener(listener: (error: ApiError) => void): () => void {
        UiUtils.API_ERROR_LISTENER = listener;
        return () => {
            if (UiUtils.API_ERROR_LISTENER === listener) {
                UiUtils.API_ERROR_LISTENER = null;
            }
        };
    }

    /**
     * Displays an API error while the app is active
     *
     * @param error API error
     */
    static showApiError(error: ApiError): void {
        const { code, message, details } = error;
        if (AppState.currentState === "active" && code !== "INVALID_TOKEN" && (message.trim() || details?.length)) {
            UiUtils.API_ERROR_LISTENER?.(error);
        }
    }

    /**
     * Formats the full API message and its details
     *
     * @param error API error
     * @returns Message and details on separate lines
     */
    static formatApiError({ message, details = [] }: ApiError): string {
        const lines = [message, ...details.map(({ message }) => message)];
        return [...new Set(lines.map(line => line.trim()).filter(Boolean))].join("\n");
    }

    /**
     * Maps API validation details to the corresponding form fields
     *
     * @param details API validation details
     * @returns Validation messages keyed by form field
     */
    static mapValidationErrors<T extends object>(details: ApiValidationErrorDetail[]): ValidationErrors<T> {
        const validationErrors = new Map<string, string[]>();
        for (const { field, message } of details) {
            if (field) {
                validationErrors.set(field, [...(validationErrors.get(field) ?? []), `- ${message}`]);
            }
        }

        return Object.fromEntries(validationErrors) as ValidationErrors<T>;
    }

    /** Clears the validation errors for a form field in state. */
    static clearValidationError<T extends object>(
        setValidationErrors: Dispatch<SetStateAction<ValidationErrors<T>>>,
        field: keyof T
    ): void {
        setValidationErrors((current) => UiUtils.removeValidationError(current, field));
    }

    /**
     * Removes the validation errors for a form field
     *
     * @param validationErrors Form validation errors
     * @param field Form field
     * @returns Validation errors without the specified field
     */
    static removeValidationError<T extends object>(
        validationErrors: ValidationErrors<T>,
        field: keyof T
    ): ValidationErrors<T> {
        const updatedErrors = { ...validationErrors };
        delete updatedErrors[field];
        return updatedErrors;
    }

    /**
     * Maps a device to labeled display properties
     *
     * @param device Device
     * @returns Device display properties
     */
    static mapDeviceProperties(device: Device): DeviceDisplayProperty[] {
        const { name, type, model, connections, ip, ssid, wifi_pass } = device;
        const properties: DeviceDisplayProperty[] = [
            { key: "name", label: UiUtils.getDeviceLabel("name"), value: name },
            { key: "type", label: UiUtils.getDeviceLabel("type"), value: UiUtils.getDeviceTypeLabel(type) }
        ];
        UiUtils.addDeviceProperty(properties, "model", UiUtils.getDeviceLabel("model"), model);
        if (connections.length > 0) {
            properties.push({
                key: "connection_type",
                label: UiUtils.getDeviceLabel("connection_type"),
                value: connections.map(({ ctype }) => UiUtils.firstToUpper(ctype))
            });
            properties.push({
                key: "mac",
                label: UiUtils.getDeviceLabel("mac"),
                value: connections.map(({ mac }) => mac)
            });
        }

        UiUtils.addDeviceProperty(properties, "ip", UiUtils.getDeviceLabel("ip"), ip);
        UiUtils.addDeviceProperty(properties, "ssid", UiUtils.getDeviceLabel("ssid"), ssid);
        UiUtils.addDeviceProperty(properties, "wifi_pass", UiUtils.getDeviceLabel("wifi_pass"), wifi_pass);
        return properties;
    }

    private static escapeWifiQrValue(value: string): string {
        return value.replace(/[\\;,:"]/g, "\\$&");
    }

    private static addDeviceProperty(
        properties: DeviceDisplayProperty[],
        key: DeviceScalarPropertyKey,
        label: string,
        value?: string | null
    ): void {
        if (value !== null && value !== undefined) {
            properties.push({ key, label, value });
        }
    }
}

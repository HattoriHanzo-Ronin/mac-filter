import { useAppContext } from "@/src/components/app-context-provider";
import { useOperationContext } from "@/src/components/operations-provider";
import DevicePicker from "@/src/components/device-picker";
import DeviceSearchInput from "@/src/components/device-search-input";
import type { Device, WifiQrDialogProps } from "@/src/types/devices";
import UiUtils from "@/src/utils/ui-utils";
import { Redirect, router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Modal, Pressable, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import QRCode from "react-native-qrcode-svg";
import { DEVICE_LIST, DEVICE_LIST_STYLES } from "@/src/styles/tab-nav-screens/style";
import { useTheme } from "@/src/components/theme-provider";
import CustomButton from "@/src/components/custom-button";
import ScreenBackground from "@/src/components/screen-background";
import LoadingWindow from "@/src/components/loading-window";

function WifiQrDialog(props: WifiQrDialogProps) {
    const { ssid, password, visible, onClose } = props;
    const { mode } = useTheme();
    const theme = DEVICE_LIST_STYLES[mode];

    async function copyPassword(): Promise<void> {
        await Clipboard.setStringAsync(password);
        UiUtils.showMessage("Contraseña copiada");
    }

    const { qrBackdrop, qrDialog, qrHelperText, qrContainer, qrActions, qrAction } = DEVICE_LIST;

    return (
        <Modal animationType="fade" onRequestClose={onClose} statusBarTranslucent transparent visible={visible}>
            <View style={qrBackdrop}>
                <View style={[qrDialog, theme.qrDialog]}>
                    <Text style={[qrHelperText, theme.valueProp]}>
                        Escanea el código para conectar a la red Wi-Fi {ssid}.
                    </Text>
                    <Text style={[qrHelperText, theme.valueProp]}>
                        Para que el filtro MAC permita el acceso, desactiva la MAC aleatoria o la dirección privada en los ajustes de esta red.
                    </Text>
                    <View style={qrContainer}>
                        <QRCode backgroundColor="white" color="black" size={210} value={UiUtils.getWifiQrPayload(ssid, password)} />
                    </View>
                    <View style={qrActions}>
                        <CustomButton buttonStyle={theme.qrCloseButton} label="Cerrar" onPress={onClose} style={qrAction} />
                        <CustomButton
                            buttonStyle={theme.primaryButton}
                            label="Copiar"
                            onPress={() => void copyPassword()}
                            style={qrAction}
                        />
                    </View>
                </View>
            </View>
        </Modal>
    );
}

export default function Index() {
    const { mode } = useTheme();
    const theme = DEVICE_LIST_STYLES[mode];
    const { devices, lastDevice, setDevices, setLastDevice, isAuthenticated, isLoading } = useAppContext();
    const { addSocketChangeListener, executeApiRequest } = useOperationContext();
    const requestVersion = useRef<number>(0);
    const [deviceId, setDeviceId] = useState<string>("");
    const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
    const [connectionTypeIndex, setConnectionTypeIndex] = useState<number>(0);
    const [isWifiQrVisible, setIsWifiQrVisible] = useState<boolean>(false);
    const deviceProperties = lastDevice ? UiUtils.mapDeviceProperties(lastDevice) : [];
    const selectDevice = useCallback((device?: Device): void => {
        setLastDevice(device ?? null);
        setDeviceId(device?.id ?? "");
        setConnectionTypeIndex(0);
    }, [setLastDevice]);
    const loadDevices = useCallback(async (isBackground = false): Promise<void> => {
        const request = ++requestVersion.current;
        const result = await executeApiRequest((apiClient) => apiClient.getDevices(), { isBackground, showError: true });
        if (request !== requestVersion.current) {
            return;
        }

        if (result.success) {
            const { data } = result;
            setDevices(data);
            selectDevice(data[0]);
            return;
        }

        if (result.error.code === "NETWORK_ERROR" || result.error.code === "INVALID_API_RESPONSE") {
            setDevices([]);
            selectDevice();
        }
    }, [executeApiRequest, selectDevice, setDevices]);

    async function deleteDevice(): Promise<void> {
        if (!lastDevice) {
            return;
        }

        const { id } = lastDevice;
        const result = await executeApiRequest((apiClient) => apiClient.deleteDevice(id));
        if (result.success) {
            const { id: deletedId } = result.data;
            const updatedDevices = devices.filter(({ id }) => id !== deletedId);
            setDevices(updatedDevices);
            selectDevice(updatedDevices[0]);
        }
    }

    async function refreshList(): Promise<void> {
        setIsRefreshing(true);
        try {
            await loadDevices();
        } finally {
            setIsRefreshing(false);
        }
    }

    useEffect(() => {
        if (!isAuthenticated) {
            return undefined;
        }

        const timeout = setTimeout(() => void loadDevices(), 0);
        return () => clearTimeout(timeout);
    }, [isAuthenticated, loadDevices]);

    useEffect(() => {
        if (!isAuthenticated) {
            return undefined;
        }

        return addSocketChangeListener(({ entity }) => {
            if (entity === "devices") {
                void loadDevices(true);
            }
        });
    }, [addSocketChangeListener, isAuthenticated, loadDevices]);

    if (!isAuthenticated) {
        return <Redirect href="/" />;
    }

    const {
        screen,
        parent,
        controlSpacing,
        scroll,
        list,
        listContent,
        listActions,
        parentButt,
        dangerButton,
        actionButton,
        parentDevProp,
        labelProp,
        connectionOptions,
        connectionOption,
        radioOuter,
        radioInner,
        connectionValue,
        valueGroup,
        valueProp,
        qrLink
    } = DEVICE_LIST;

    return (
        <ScreenBackground>
            <View style={[screen, theme.screen]}>
                <View style={parent}>
                    <DevicePicker devices={devices} selectedDeviceId={deviceId} onSelect={selectDevice} style={controlSpacing} />
                    <DeviceSearchInput devices={devices} onSelect={selectDevice} style={controlSpacing} />
                    <FlatList
                        key={lastDevice?.id ?? "empty"}
                        style={scroll}
                        contentContainerStyle={[list, listContent]}
                        data={deviceProperties}
                        extraData={connectionTypeIndex}
                        onRefresh={() => void refreshList()}
                        refreshing={isRefreshing}
                        initialNumToRender={deviceProperties.length}
                        ListFooterComponent={
                            <View style={listActions}>
                                <View style={parentButt}>
                                    <CustomButton
                                        buttonStyle={dangerButton}
                                        disabled={isLoading || !lastDevice}
                                        label="Borrar"
                                        onPress={() => void deleteDevice()}
                                        style={actionButton}
                                    />
                                    {lastDevice?.mac_filter && (
                                        <CustomButton
                                            buttonStyle={theme.primaryButton}
                                            disabled={isLoading}
                                            label="Filtro MAC"
                                            onPress={() => router.push("/mac-filter")}
                                            style={actionButton}
                                        />
                                    )}
                                    {lastDevice?.type === "ROUTER" && (
                                        <CustomButton
                                            buttonStyle={theme.primaryButton}
                                            disabled={isLoading}
                                            label="Administrar"
                                            onPress={() => router.push("/access-router")}
                                            style={actionButton}
                                        />
                                    )}
                                </View>
                            </View>
                        }
                        maxToRenderPerBatch={deviceProperties.length}
                        removeClippedSubviews={false}
                        renderItem={({ item: { label, key, value } }) => {
                            return (
                                <View style={[parentDevProp, theme.parentDevProp]}>
                                    <Text style={[labelProp, theme.labelProp]}>{label}:</Text>
                                    {key === "connection_type" ? (
                                        <View style={connectionOptions}>
                                            {value.map((connectionType, connectionIndex) => {
                                                return (
                                                    <Pressable
                                                        key={connectionType}
                                                        style={connectionOption}
                                                        onPress={() => setConnectionTypeIndex(connectionIndex)}
                                                    >
                                                        <View style={[radioOuter, theme.radioOuter]}>
                                                            {connectionTypeIndex === connectionIndex && <View style={[radioInner, theme.radioInner]} />}
                                                        </View>
                                                        <Text style={[connectionValue, theme.valueProp]}>{connectionType}</Text>
                                                    </Pressable>
                                                );
                                            })}
                                        </View>
                                    ) : (
                                        <View style={valueGroup}>
                                            <Text selectable style={[valueProp, theme.valueProp]}>
                                                {key === "mac" ? value[connectionTypeIndex] : value}
                                            </Text>
                                            {lastDevice?.ssid &&
                                                ((key === "wifi_pass" && lastDevice.wifi_pass) ||
                                                    (key === "ssid" && !lastDevice.wifi_pass)) && (
                                                <Pressable hitSlop={8} onPress={() => setIsWifiQrVisible(true)}>
                                                    <Text style={[qrLink, theme.qrLink]}>Conectar por QR</Text>
                                                </Pressable>
                                            )}
                                        </View>
                                    )}
                                </View>
                            );
                        }}
                        keyExtractor={({ key }) => key}
                    />
                </View>
            </View>
            <LoadingWindow />
            <WifiQrDialog
                onClose={() => setIsWifiQrVisible(false)}
                password={lastDevice?.wifi_pass ?? ""}
                ssid={lastDevice?.ssid ?? ""}
                visible={isWifiQrVisible}
            />
        </ScreenBackground>
    );
}

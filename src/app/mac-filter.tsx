import DevicePicker from "@/src/components/device-picker";
import DeviceSearchInput from "@/src/components/device-search-input";
import { Redirect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppContext } from "../components/app-context-provider";
import { useOperationContext } from "../components/operations-provider";
import { MAC_FILTER, MAC_FILTER_DYNAMIC, MAC_FILTER_STYLES } from "@/src/styles/app/style";
import { useTheme } from "@/src/components/theme-provider";
import CustomButton from "../components/custom-button";
import ScreenBackground from "../components/screen-background";
import LoadingWindow from "../components/loading-window";
import type { Device } from "../types/devices";
import UiUtils from "../utils/ui-utils";

export default function MacFilter() {
    const { lastDevice, isAuthenticated, isLoading } = useAppContext();
    const { addSocketChangeListener, executeApiRequest } = useOperationContext();
    const { mode } = useTheme();
    const theme = MAC_FILTER_STYLES[mode];
    const routerId = lastDevice?.id;
    const safeBottom = useSafeAreaInsets().bottom + 12;
    const [showAllowed, setShowAllowed] = useState<boolean>(true);
    const [devices, setDevices] = useState<Device[]>([]);
    const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
    const [selectedDevice, setSelectedDevice] = useState<Device | undefined>(undefined);
    const [connectionTypeIndex, setConnectionTypeIndex] = useState<number>(0);
    const deviceProperties = selectedDevice
        ? UiUtils.mapDeviceProperties(selectedDevice).filter(({ key }) => key === "name" || key === "connection_type" || key === "mac")
        : [];
    const selectDevice = useCallback((device?: Device): void => {
        setSelectedDevice(device);
        setSelectedDeviceId(device?.id ?? "");
        setConnectionTypeIndex(0);
    }, []);
    const loadDevices = useCallback(async (): Promise<void> => {
        if (!routerId) {
            return;
        }

        const result = await executeApiRequest((apiClient) => {
            return showAllowed ? apiClient.getAllowedDevices(routerId) : apiClient.getNotAllowedDevices(routerId);
        });
        if (result.success) {
            const { data } = result;
            setDevices(data);
            selectDevice(data[0]);
        }
    }, [executeApiRequest, routerId, selectDevice, showAllowed]);

    async function handleWhitelistPress(): Promise<void> {
        if (!selectedDevice || !routerId) {
            return;
        }

        const { id, connections } = selectedDevice;
        const connection = connections[connectionTypeIndex];
        if (!connection) {
            return;
        }

        const { mac } = connection;
        const request = { routerId, id, mac };
        const result = await executeApiRequest((apiClient) => {
            return showAllowed ? apiClient.deleteWhitelist(request) : apiClient.createWhitelist(request);
        });
        if (!result.success) {
            return;
        }

        const { id: updatedId, mac: updatedMac } = result.data;
        const updatedDevices = devices.flatMap((device) => {
            const { id, connections } = device;
            if (id !== updatedId) {
                return [device];
            }

            const remainingConnections = connections.filter(({ mac }) => mac !== updatedMac);
            return remainingConnections.length > 0 ? [{ ...device, connections: remainingConnections }] : [];
        });
        setDevices(updatedDevices);
        selectDevice(updatedDevices.find(({ id }) => id === updatedId) ?? updatedDevices[0]);
    }

    useEffect(() => {
        const timeout = setTimeout(() => void loadDevices(), 0);
        return () => clearTimeout(timeout);
    }, [loadDevices]);

    useEffect(() => addSocketChangeListener(() => void loadDevices()), [addSocketChangeListener, loadDevices]);

    if (!isAuthenticated) {
        return <Redirect href="/" />;
    }

    const {
        screen,
        parent,
        segmentedControl,
        segment,
        segmentText,
        controlSpacing,
        scroll,
        list,
        listContent,
        listActions,
        dangerButton,
        parentDevProp,
        labelProp,
        connectionOptions,
        connectionOption,
        radioOuter,
        radioInner,
        connectionValue,
        valueProp
    } = MAC_FILTER;

    return (
        <ScreenBackground>
            <View style={[screen, theme.screen]}>
                <View style={[parent, MAC_FILTER_DYNAMIC.safeArea(safeBottom)]}>
                    <View style={[segmentedControl, theme.segmentedControl]}>
                        <Pressable
                            disabled={isLoading}
                            onPress={() => !showAllowed && setShowAllowed(true)}
                            style={[segment, showAllowed && theme.activeSegment]}
                        >
                            <Text style={[segmentText, theme.segmentText, showAllowed && theme.activeSegmentText]}>
                                Permitidos
                            </Text>
                        </Pressable>
                        <Pressable
                            disabled={isLoading}
                            onPress={() => showAllowed && setShowAllowed(false)}
                            style={[segment, !showAllowed && theme.activeSegment]}
                        >
                            <Text style={[segmentText, theme.segmentText, !showAllowed && theme.activeSegmentText]}>
                                No permitidos
                            </Text>
                        </Pressable>
                    </View>
                    <DevicePicker devices={devices} selectedDeviceId={selectedDeviceId} onSelect={selectDevice} style={controlSpacing} />
                    <DeviceSearchInput devices={devices} onSelect={selectDevice} style={controlSpacing} />
                    <FlatList
                        key={selectedDevice?.id ?? "empty"}
                        style={scroll}
                        contentContainerStyle={[list, listContent]}
                        data={deviceProperties}
                        extraData={connectionTypeIndex}
                        initialNumToRender={deviceProperties.length}
                        ListFooterComponent={
                            <View style={listActions}>
                                <CustomButton
                                    buttonStyle={showAllowed ? dangerButton : theme.primaryButton}
                                    disabled={isLoading || !selectedDevice}
                                    label={showAllowed ? "Quitar" : "Añadir"}
                                    onPress={() => void handleWhitelistPress()}
                                />
                            </View>
                        }
                        maxToRenderPerBatch={deviceProperties.length}
                        removeClippedSubviews={false}
                        renderItem={({ item: { label, key, value } }) => {
                            return (
                                <View style={parentDevProp}>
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
                                                            {connectionTypeIndex === connectionIndex && (
                                                                <View style={[radioInner, theme.radioInner]} />
                                                            )}
                                                        </View>
                                                        <Text style={[connectionValue, theme.valueProp]}>{connectionType}</Text>
                                                    </Pressable>
                                                );
                                            })}
                                        </View>
                                    ) : (
                                        <Text selectable style={[valueProp, theme.valueProp]}>
                                            {key === "mac" ? value[connectionTypeIndex] : value}
                                        </Text>
                                    )}
                                </View>
                            );
                        }}
                        keyExtractor={({ key }) => key}
                    />
                </View>
            </View>
            <LoadingWindow />
        </ScreenBackground>
    );
}

import { Ionicons } from "@expo/vector-icons";
import { FlatList, Modal, Pressable, Text, View } from "react-native";
import type { Device, DevicePickerProps } from "../types/devices";
import UiUtils from "../utils/ui-utils";
import {
    COMMON_COMPONENTS,
    COMMON_COMPONENT_STYLES,
    COMMON_COMPONENTS_PALETTE
} from "@/src/styles/components/style";
import { useState } from "react";
import { useTheme } from "./theme-provider";

export default function DevicePicker(props: DevicePickerProps) {
    const { devices, selectedDeviceId, onSelect, style } = props;
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const { mode } = useTheme();
    const theme = COMMON_COMPONENT_STYLES[mode];
    const { picker } = COMMON_COMPONENTS_PALETTE[mode];
    const selectedDevice = devices.find(({ id }) => id === selectedDeviceId);

    function selectDevice(device: Device): void {
        onSelect(device);
        setIsOpen(false);
    }

    const {
        pickerContainer,
        picker: basePicker,
        pickerBackdrop,
        pickerDialog,
        pickerOption,
        pickerOptionPressed,
        pickerItem
    } = COMMON_COMPONENTS;

    return (
        <>
            <Pressable
                accessibilityRole="button"
                disabled={devices.length === 0}
                onPress={() => setIsOpen(true)}
                style={[pickerContainer, theme.pickerContainer, style]}
            >
                <Text numberOfLines={1} style={[basePicker, theme.picker]}>
                    {selectedDevice ? UiUtils.getDeviceDisplayName(selectedDevice.name, selectedDevice.model ?? "") : "Sin dispositivos"}
                </Text>
                <Ionicons color={picker} name="chevron-down" size={18} />
            </Pressable>
            <Modal animationType="fade" onRequestClose={() => setIsOpen(false)} transparent visible={isOpen}>
                <Pressable style={pickerBackdrop} onPress={() => setIsOpen(false)}>
                    <View style={[pickerDialog, theme.pickerDialog]}>
                        <FlatList
                            data={devices}
                            keyExtractor={({ id }) => id}
                            renderItem={({ item }) => {
                                return (
                                    <Pressable
                                        onPress={() => selectDevice(item)}
                                        style={({ pressed }) => {
                                            return [
                                                pickerOption,
                                                theme.pickerOption,
                                                item.id === selectedDeviceId && theme.selectedPickerOption,
                                                pressed && pickerOptionPressed
                                            ];
                                        }}
                                    >
                                        <Text numberOfLines={2} style={[pickerItem, theme.picker]}>
                                            {UiUtils.getDeviceDisplayName(item.name, item.model ?? "")}
                                        </Text>
                                        {item.id === selectedDeviceId && (
                                            <Ionicons color={picker} name="checkmark" size={20} />
                                        )}
                                    </Pressable>
                                );
                            }}
                        />
                    </View>
                </Pressable>
            </Modal>
        </>
    );
}

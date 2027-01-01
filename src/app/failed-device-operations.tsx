import { Redirect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppContext } from "../components/app-context-provider";
import CustomButton from "../components/custom-button";
import { useOperationContext } from "../components/operations-provider";
import ScreenBackground from "../components/screen-background";
import { Dialog } from "../components/user-menu";
import { useTheme } from "../components/theme-provider";
import { FAILED_DEVICE_OPERATIONS, FAILED_DEVICE_OPERATIONS_STYLES } from "../styles/app/failed-device-operations";
import type { Device } from "../types/devices";
import type { ApiResponse } from "../types/api-response";
import type {
    FailedDeviceOperation,
    FailedDeviceOperationResolution,
    FailedDeviceOperationType,
    FailedDeviceOperationsPage
} from "../types/failed-device-operations";

const OPERATION_LABELS: Record<FailedDeviceOperationType, string> = {
    CREATE: "Crear dispositivo",
    UPDATE: "Actualizar dispositivo",
    DELETE: "Borrar dispositivo",
    WHITELIST_CREATE: "Permitir acceso",
    WHITELIST_DELETE: "Quitar acceso"
};

type FailedOperationCardProps = {
    operation: FailedDeviceOperation;
    devices: Device[];
    resolveDisabled: boolean;
    onResolve: (resolution: FailedDeviceOperationResolution) => void;
};

function FailedOperationCard(props: FailedOperationCardProps) {
    const { operation: { id: operationId, type, device_id, created_at, items }, devices, resolveDisabled, onResolve } = props;
    const { mode } = useTheme();
    const { card: themedCard, text, secondaryText, item: themedItem } = FAILED_DEVICE_OPERATIONS_STYLES[mode];
    const { card, title, details, item, resolveButton } = FAILED_DEVICE_OPERATIONS;
    const deviceName = devices.find(({ id }) => id === device_id)?.name ?? device_id;

    return (
        <View style={[card, themedCard]}>
            <Text accessibilityRole="header" style={[title, text]}>{OPERATION_LABELS[type]}</Text>
            <Text selectable style={[details, text]}>Dispositivo: {deviceName}</Text>
            <Text style={[details, secondaryText]}>{new Date(created_at).toLocaleString("es-ES")}</Text>
            {items.map(({ id, router_id, ctype, action, key, old_mac, new_mac }) => {
                const routerName = devices.find(({ id: deviceId }) => deviceId === router_id)?.name ?? router_id;
                const actionLabel = action ? `${action === "ADD" ? "Añadir" : "Quitar"} · ${ctype}` : ctype;
                return (
                    <View key={id} style={[item, themedItem]}>
                        <Text style={[details, text]}>{actionLabel}{key ? ` · ${key}` : ""}</Text>
                        <Text selectable style={[details, secondaryText]}>Router: {routerName}</Text>
                        {old_mac && <Text selectable style={[details, secondaryText]}>MAC anterior: {old_mac}</Text>}
                        {new_mac && <Text selectable style={[details, secondaryText]}>MAC nueva: {new_mac}</Text>}
                        <CustomButton
                            disabled={resolveDisabled}
                            label="Marcar como resuelta"
                            onPress={() => onResolve({ operationId, itemId: id })}
                            style={resolveButton}
                        />
                    </View>
                );
            })}
        </View>
    );
}

export default function FailedDeviceOperations() {
    const { isAuthenticated, user, devices } = useAppContext();
    const canRead = isAuthenticated && user?.roles.includes("NET");
    const { executeApiRequest, addSocketChangeListener } = useOperationContext();
    const { mode } = useTheme();
    const { text } = FAILED_DEVICE_OPERATIONS_STYLES[mode];
    const { screen, list, footer, button, empty, emptyText } = FAILED_DEVICE_OPERATIONS;
    const [page, setPage] = useState<FailedDeviceOperationsPage | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadFailed, setLoadFailed] = useState<boolean>(false);
    const [pendingResolution, setPendingResolution] = useState<FailedDeviceOperationResolution | null>(null);
    const [isResolving, setIsResolving] = useState<boolean>(false);
    const requestVersion = useRef<number>(0);

    const loadPage = useCallback(async (pageNumber: number): Promise<void> => {
        const request = ++requestVersion.current;
        function fetchPage(page: number): Promise<ApiResponse<FailedDeviceOperationsPage>> {
            return executeApiRequest(client => client.getFailedDeviceOperations({ page }), { isBackground: true, showError: true });
        }

        setIsLoading(true);
        let result = await fetchPage(pageNumber);
        if (result.success && result.data.data.length === 0 && pageNumber > 1 && request === requestVersion.current) {
            result = await fetchPage(pageNumber - 1);
        }

        if (request !== requestVersion.current) {
            return;
        }

        if (result.success) {
            setPage(result.data);
        }

        setLoadFailed(!result.success);
        setIsLoading(false);
    }, [executeApiRequest]);

    async function confirmResolution(): Promise<void> {
        if (!pendingResolution || isResolving) {
            return;
        }

        setPendingResolution(null);
        setIsResolving(true);
        try {
            const result = await executeApiRequest(client => client.resolveFailedDeviceOperationItem(pendingResolution));
            if (result.success) {
                await loadPage(page?.page ?? 1);
            }
        } finally {
            setIsResolving(false);
        }
    }

    useEffect(() => {
        if (!canRead) {
            return undefined;
        }

        const timeout = setTimeout(() => void loadPage(1), 0);
        const removeListener = addSocketChangeListener(({ entity }) => {
            if (entity === "failed_device_operations") {
                void loadPage(1);
            }
        });

        return () => {
            clearTimeout(timeout);
            removeListener();
        };
    }, [addSocketChangeListener, canRead, loadPage]);

    if (!isAuthenticated) {
        return <Redirect href="/" />;
    }

    if (!canRead) {
        return <Redirect href="/tab-nav-screens" />;
    }

    return (
        <ScreenBackground>
            <SafeAreaView edges={["bottom"]} style={screen}>
                <FlatList
                    contentContainerStyle={list}
                    data={page?.data ?? []}
                    keyExtractor={({ id }) => id}
                    onRefresh={() => void loadPage(1)}
                    refreshing={isLoading}
                    renderItem={({ item }) => {
                        return (
                            <FailedOperationCard
                                operation={item}
                                devices={devices}
                                resolveDisabled={isLoading || isResolving}
                                onResolve={setPendingResolution}
                            />
                        );
                    }}
                    ListEmptyComponent={isLoading ? undefined : (
                        <View style={empty}>
                            <Text style={[emptyText, text]}>
                                {loadFailed ? "No se pudieron cargar las operaciones." : "No hay operaciones fallidas."}
                            </Text>
                            {loadFailed && <CustomButton label="Reintentar" onPress={() => void loadPage(1)} />}
                        </View>
                    )}
                    ListFooterComponent={page && (page.page > 1 || page.hasMore) ? (
                        <View style={footer}>
                            <CustomButton disabled={isLoading || isResolving || page.page === 1} label="Anterior" onPress={() => void loadPage(page.page - 1)} style={button} />
                            <Text style={text}>Página {page.page}</Text>
                            <CustomButton disabled={isLoading || isResolving || !page.hasMore} label="Siguiente" onPress={() => void loadPage(page.page + 1)} style={button} />
                        </View>
                    ) : undefined}
                />
                {pendingResolution && (
                    <Dialog visible onCancel={() => setPendingResolution(null)} onAccept={() => void confirmResolution()}>
                        <Text style={text}>¿Confirmas que ya corregiste manualmente este fallo en el router?</Text>
                    </Dialog>
                )}
            </SafeAreaView>
        </ScreenBackground>
    );
}

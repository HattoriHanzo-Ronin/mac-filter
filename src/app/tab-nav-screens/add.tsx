import { Redirect } from "expo-router";
import DeviceForm from "@/src/components/device-form";
import ScreenBackground from "@/src/components/screen-background";
import type { DeviceFormRequest } from "@/src/types/form";
import { useAppContext } from "@/src/components/app-context-provider";
import { useOperationContext } from "@/src/components/operations-provider";
import type { ApiErrorResponse } from "@/src/types/api-response";
import LoadingWindow from "@/src/components/loading-window";

export default function Add() {
    const { setDevices, isAuthenticated } = useAppContext();
    const { executeApiRequest } = useOperationContext();

    async function createDevice(request: DeviceFormRequest): Promise<ApiErrorResponse | undefined> {
        if ("id" in request) {
            throw new Error("Creation requires a device without an identifier");
        }

        const result = await executeApiRequest((apiClient) => apiClient.createDevice(request), { showValidationError: false });
        if (!result.success) {
            return result;
        }

        setDevices((devices) => [...devices, result.data]);
        return undefined;
    }

    if (!isAuthenticated) {
        return <Redirect href="/" />;
    }

    return (
        <ScreenBackground>
            <DeviceForm onSubmit={createDevice} />
            <LoadingWindow />
        </ScreenBackground>
    );
}

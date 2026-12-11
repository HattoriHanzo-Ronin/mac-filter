import { Redirect } from "expo-router";
import type { DeviceFormRequest } from "@/src/types/form";
import { useAppContext } from "@/src/components/app-context-provider";
import { useOperationContext } from "@/src/components/operations-provider";
import DeviceForm from "@/src/components/device-form";
import ScreenBackground from "@/src/components/screen-background";
import type { ApiErrorResponse } from "@/src/types/api-response";
import LoadingWindow from "@/src/components/loading-window";

export default function Edit() {
    const { lastDevice, setDevices, setLastDevice, isAuthenticated } = useAppContext();
    const { executeApiRequest } = useOperationContext();

    async function updateDevice(request: DeviceFormRequest): Promise<ApiErrorResponse | undefined> {
        if (!("id" in request)) {
            throw new Error("Updating a device requires an identifier");
        }

        const result = await executeApiRequest((apiClient) => apiClient.updateDevice(request), { showValidationError: false });
        if (!result.success) {
            return result;
        }

        const { data } = result;
        const selectedId = lastDevice?.id;
        setDevices((devices) => devices.map((device) => (device.id === selectedId ? data : device)));
        setLastDevice(data);
        return undefined;
    }

    if (!isAuthenticated) {
        return <Redirect href="/" />;
    }

    if (!lastDevice) {
        return <Redirect href="/tab-nav-screens" />;
    }

    return (
        <ScreenBackground>
            <DeviceForm onSubmit={updateDevice} device={lastDevice} />
            <LoadingWindow />
        </ScreenBackground>
    );
}

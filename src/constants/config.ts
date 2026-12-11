const API_REQUEST_TIMEOUT_MS = 10000;
const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "";

if (!API_URL) {
    throw new Error("EXPO_PUBLIC_API_URL es obligatoria");
}

export default API_URL;
export { API_REQUEST_TIMEOUT_MS };

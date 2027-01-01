import { deleteItemAsync, getItemAsync, setItemAsync } from "expo-secure-store";
import type KeyValueStorage from "../storage";

/**
 * Secure storage adapter
 *
 * @author HattoriHanzo-Ronin
 */
export default class SecureStore implements KeyValueStorage {
    async set<T>(key: string, payload: T) {
        await setItemAsync(key, JSON.stringify(payload));
    }

    async get<T>(key: string) {
        const result = await getItemAsync(key);
        if (result) {
            const value: T = JSON.parse(result);
            return value;
        }

        return null;
    }

    async delete(key: string) {
        await deleteItemAsync(key);
    }
}

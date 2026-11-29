import { deleteItemAsync, getItemAsync, setItemAsync } from "expo-secure-store";
import type KeyValueStorage from "../storage";

/**
 * Secure storage adapter
 *
 * @author HattoriHanzo-Ronin
 */
export default class SecureStore implements KeyValueStorage {
    /**
     * Stores a value securely
     *
     * @param key Storage key
     * @param payload Value to store
     */
    async set<T>(key: string, payload: T) {
        await setItemAsync(key, JSON.stringify(payload));
    }

    /**
     * Returns a securely stored value
     *
     * @param key Storage key
     * @returns Stored value or null
     */
    async get<T>(key: string) {
        const result = await getItemAsync(key);
        if (result) {
            const value: T = JSON.parse(result);
            return value;
        }

        return null;
    }

    /**
     * Deletes a securely stored value
     *
     * @param key Storage key
     */
    async delete(key: string) {
        await deleteItemAsync(key);
    }
}

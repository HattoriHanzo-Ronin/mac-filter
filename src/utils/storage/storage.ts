/**
 * Persistent key-value storage
 *
 * @author HattoriHanzo-Ronin
 */
export default interface Storage {
    /**
     * Returns a stored value
     *
     * @param {string} key Storage key
     * @returns {Promise<T | null>} Stored value or null
     */
    get<T>(key: string): Promise<T | null>;

    /**
     * Stores a value
     *
     * @param {string} key Storage key
     * @param {T} payload Value to store
     */
    set<T>(key: string, payload: T): Promise<void>;

    /**
     * Deletes a stored value
     *
     * @param {string} key Storage key
     */
    delete(key: string): Promise<void>;
}

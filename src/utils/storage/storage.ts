/** Persistent key-value storage contract */
export default interface Storage {
    get<T>(key: string): Promise<T | null>;
    set<T>(key: string, payload: T): Promise<void>;
    delete(key: string): Promise<void>;
}

export type { Storage };

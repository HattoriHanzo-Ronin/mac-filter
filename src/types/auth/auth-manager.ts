import type AppContextValue from "../app-context";
import type ApiClient from "../../utils/api/api-client";
import type KeyValueStorage from "../../utils/storage/storage";

export type AuthSessionState = { interceptorId: number | null; generation: number; revision: number; tokenUpdates: Promise<void> };

/**
 * Dependencies supplied to a token authentication manager
 *
 * @author HattoriHanzo-Ronin
 */
export default interface AuthManagerDependencies<HttpClient> {
    readonly setIsAuthenticated: AppContextValue["setIsAuthenticated"];
    readonly setUser: AppContextValue["setUser"];
    readonly apiClient: ApiClient;
    readonly storage: KeyValueStorage;
    readonly httpClient: HttpClient;
}

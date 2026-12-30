import type KeyValueStorage from "../../utils/storage/storage";

/**
 * Dependencies supplied to an API client implementation
 *
 * @author HattoriHanzo-Ronin
 */
export default interface ApiClientDependencies<HttpClient> {
    readonly apiUrl: string;
    readonly storage: KeyValueStorage;
    readonly httpClient: HttpClient;
}

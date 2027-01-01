import type KeyValueStorage from "../../utils/storage/storage";

export default interface ApiClientDependencies<HttpClient> {
    readonly apiUrl: string;
    readonly storage: KeyValueStorage;
    readonly httpClient: HttpClient;
}

import type { LoginRequest, LoginResult, RestoreSessionOptions, SessionRestoreResult } from "../../types/auth";
import type { ApiValidationErrorDetail } from "../../types/api-error";

/**
 * Token authentication and session lifecycle
 *
 * @author HattoriHanzo-Ronin
 */
export default interface AuthManager {
    /**
     * Authenticates a user with credentials
     *
     * @param credentials Login credentials
     * @returns Validation error details or nothing
     */
    login(credentials: LoginRequest): Promise<ApiValidationErrorDetail[] | undefined>;

    /**
     * Authenticates a user and reports the outcome of the login attempt
     *
     * @param credentials Login credentials
     * @returns Login outcome
     */
    loginResult(credentials: LoginRequest): Promise<LoginResult>;

    /**
     * Restores the current authentication session
     *
     * @returns Whether the session was restored
     */
    restoreSession(): Promise<boolean>;

    /**
     * Restores the session and preserves a refresh error
     *
     * @param options.requestRevision Session revision used by the failed request
     * @param options.showError Whether to display a refresh failure
     * @returns Session restoration result
     */
    restoreSessionResult(options?: number | RestoreSessionOptions): Promise<SessionRestoreResult>;

    /**
     * Closes the current authentication session
     */
    logout(): Promise<void>;

    /**
     * Returns the current session revision
     */
    getRevision(): number;
}

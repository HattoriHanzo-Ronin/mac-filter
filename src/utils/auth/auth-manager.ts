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
     * @param {LoginRequest} credentials Login credentials
     * @returns {Promise<ApiValidationErrorDetail[] | undefined>} Validation error details or nothing
     */
    login(credentials: LoginRequest): Promise<ApiValidationErrorDetail[] | undefined>;

    /**
     * Authenticates a user and reports the outcome of the login attempt
     *
     * @param {LoginRequest} credentials Login credentials
     * @returns {Promise<LoginResult>} Login outcome
     */
    loginResult(credentials: LoginRequest): Promise<LoginResult>;

    /**
     * Restores the current authentication session
     *
     * @returns {Promise<boolean>} Whether the session was restored
     */
    restoreSession(): Promise<boolean>;

    /**
     * Restores the session and preserves a refresh error
     *
     * @param {number | RestoreSessionOptions} options Session revision when passed as a number, or session restoration options
     * @param {number | undefined} options.requestRevision Session revision used by the failed request
     * @param {boolean | undefined} options.showError Whether to display a refresh failure
     * @returns {Promise<SessionRestoreResult>} Session restoration result
     */
    restoreSessionResult(options?: number | RestoreSessionOptions): Promise<SessionRestoreResult>;

    /**
     * Closes the current authentication session
     */
    logout(): Promise<void>;

    /**
     * Returns the current session revision
     *
     * @returns {number} Current session revision
     */
    getRevision(): number;
}

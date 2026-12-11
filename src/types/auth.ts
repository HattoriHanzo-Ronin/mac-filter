import type { ApiError, ApiValidationErrorDetail } from "./api-error";

type UserRole = "ADMIN" | "FTP" | "NET";

export interface LoginRequest {
    username: string;
    password: string;
}

export interface RefreshTokenRequest {
    refreshToken: string;
}

export interface AuthUser {
    id: string;
    username: string;
    roles: UserRole[];
    scope?: UserRole[];
}

interface AuthResponse extends RefreshTokenRequest {
    user: AuthUser;
    accessToken: string;
}

export type LogoutRequest = RefreshTokenRequest;
export type LoginResponse = AuthResponse;
export type RefreshTokenResponse = AuthResponse;

/** Result of a login attempt with validation details when available */
export type LoginResult = { success: true } | { success: false; details?: ApiValidationErrorDetail[] };

export type RestoreSessionOptions = { requestRevision?: number; showError?: boolean };

/** Session restoration result with an error when refresh was attempted */
export type SessionRestoreResult = { success: true } | { success: false; error?: ApiError };

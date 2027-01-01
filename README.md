# Mac Filter

[![Expo](https://img.shields.io/badge/Expo-000020?logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React_Native-20232A?logo=react&logoColor=61DAFB)](https://reactnative.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![pnpm](https://img.shields.io/badge/pnpm-F69220?logo=pnpm&logoColor=white)](https://pnpm.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Mac Filter is a React Native application built with Expo for managing network devices and router MAC-filter rules from a mobile device.

It acts as the client for a broader network-management system: the app communicates with a REST API that stores the device inventory and applies supported changes to the routers. When direct access is needed, the app can also open a router's administration interface in an authenticated WebView.

```mermaid
flowchart LR
    User[Authorized user] --> App[Mac Filter app]
    App --> API[Network-management API]
    API --> DB[(Device inventory)]
    API --> Router[Router automation]
    App -. Direct administration .-> WebView[Router WebView]
    WebView --> Router
```

## Why this project?

Managing new devices used to mean adding their MAC addresses to the routers manually. That made the developer's family dependent on him whenever a device needed access and left the device inventory scattered across notes.

Mac Filter turns that manual process into a shared, repeatable workflow. The database provides a central inventory of devices and their connections, the API automates supported router operations, and the mobile app gives authorized family members a practical way to manage access without waiting for the developer. It also makes the same administration work faster and more reliable for the developer himself.

## Features

| Area | Capabilities |
| --- | --- |
| Authentication | JWT authentication, secure token storage with Expo SecureStore and a retry action for connection failures during session restoration |
| Device inventory | Create, list, update and delete network devices with one or more interfaces |
| Router management | Store router details, open its administration interface and manage MAC-filter rules |
| MAC filtering | Search devices by name or MAC and move interfaces between allowed and blocked lists |
| Failed operations | NET users can open a paginated list from the user menu and mark individual failures as resolved after correcting them manually on the router |
| Data synchronization | Version-based WebSocket notifications, automatic reconnection in the foreground and pull-to-refresh for device and MAC-filter lists |
| Wi-Fi sharing | Generate a password QR code locally and copy its value without sending it to a third party |
| Interface | Reusable form controls, responsive layouts, loading states and full light/dark theme support |
| Error handling | Normalized API responses, scrollable error dialogs and field-level server validation |

## Screenshots

<table>
  <tr>
    <td align="center"><strong>Login</strong></td>
    <td align="center"><strong>Edit device</strong></td>
    <td align="center"><strong>MAC Filter</strong></td>
  </tr>
  <tr>
    <td><img src="screenshots/login-dark.png" alt="Mac Filter login in dark theme" width="260" /></td>
    <td><img src="screenshots/edit-device-dark.png" alt="Device editing form in dark theme" width="260" /></td>
    <td><img src="screenshots/mac-filter-dark.png" alt="MAC Filter screen in dark theme" width="260" /></td>
  </tr>
  <tr>
    <td align="center"><strong>Light theme</strong></td>
    <td align="center"><strong>Device list &amp; Wi-Fi QR</strong></td>
    <td align="center"><strong>User menu</strong></td>
  </tr>
  <tr>
    <td><img src="screenshots/edit-device-light.png" alt="Device editing form in light theme" width="260" /></td>
    <td><img src="screenshots/wifi-qr-light.png" alt="Wi-Fi QR dialog opened from the device list" width="260" /></td>
    <td><img src="screenshots/user-menu-dark.png" alt="Main device list with the user menu open in dark theme" width="260" /></td>
  </tr>
</table>

> The screenshots use test data. Do not publish real router credentials, Wi-Fi passwords or private device identifiers.

## Application Flow

```mermaid
flowchart TD
    Start[App starts] --> Restore[Restore session]
    Restore -->|Valid refresh token| Devices[Device workspace]
    Restore -->|No valid session| Login[Login]
    Login -->|Success| Devices

    Devices --> Add[Add device]
    Devices --> List[List and inspect devices]
    Devices --> Edit[Edit or delete device]
    Devices --> Failures[Review failed operations from the user menu]
    Failures --> Resolve[Confirm a manual correction]
    List --> QR[Share Wi-Fi credentials]
    List --> Filter[Manage MAC-filter rules]
    List --> Router[Open router administration]
```

The authenticated workspace is organized around three device tabs: add, list and edit. Router administration, Wi-Fi sharing and MAC filtering are contextual actions reached from the selected device, so their behavior does not need to be repeated in a separate screen-by-screen catalogue.

## Architecture

The application separates HTTP transport, session management, persistence and React state so screens remain focused on user interaction.

```mermaid
flowchart TD
    UI[Screens and components] --> Context[AppContext]
    UI --> Operations[OperationsProvider]
    Operations --> Auth[AuthManager]
    Operations --> API[ApiClient]
    Auth --> API
    Auth --> Storage[Storage abstraction]
    Storage --> Secure[Expo SecureStore]
    API --> Backend[REST API]
    API --> Socket[WebSocket notifications]
    Socket --> Backend
    Operations --> Loading[LoadingManager]
    UI --> Feedback[UiUtils]
```

| Layer | Responsibility |
| --- | --- |
| Screens and components | Render state, collect input and map validation errors to controls |
| AppContext | Hold authenticated user, loading state and selected-device state |
| OperationsProvider | Run API operations and manage authentication, loading, error dialogs and socket recovery |
| AuthManager / TokenAuthManager | Define and implement login, refresh, logout, token persistence and the authorization interceptor |
| ApiClient / AxiosApiClient | Define API operations and implement Axios transport, response validation and error normalization |
| Storage | Hide persistence details behind a small interface implemented with SecureStore |
| LoadingManager | Track overlapping operations and reset loading state |
| UiUtils | Present general feedback and visual transformations |

The API remains the authority for permissions, security and business rules. The app maps server validation errors to the relevant fields instead of duplicating backend rules in the client.

### Session lifecycle

```mermaid
sequenceDiagram
    participant App
    participant Auth as AuthManager
    participant Store as SecureStore
    participant API

    App->>Auth: restoreSessionResult()
    Auth->>Store: Read refresh token
    alt Saved refresh token exists
        Auth->>API: POST /auth/refresh
        alt Refresh succeeds
            API-->>Auth: User and rotated tokens
            Auth->>Store: Persist both tokens
            Auth-->>App: Install access token and restore session
        else Connection or response failure
            Auth-->>App: Keep saved session and offer a retry
        else Invalid token
            Auth->>Store: Clear saved tokens
            Auth-->>App: Require manual login
        end
    else No refresh token
        Auth-->>App: Require manual login
    end
```

The access and refresh tokens are stored in SecureStore. The Axios interceptor attaches the current access token and is replaced after successful authentication. Concurrent requests share a token refresh. A request rejected with `INVALID_TOKEN` can be retried once after refresh. A successful logout clears the local session and removes the tokens, including when a refresh write is still pending. The login screen opens the device workspace after a successful refresh or manual login.

### Socket lifecycle

While the application is active, `OperationsProvider` renews the socket session every ten minutes and schedules a retry after an unexpected disconnect or a temporary API failure. `ApiClient` sends the access token and subscribes to device, whitelist and failed-operation notifications when the WebSocket opens. Notifications with a different version trigger an HTTP refresh. The failed-operations screen also supports pull-to-refresh, and its header and hardware back actions return to the device tabs. Moving the app to the background suspends the connection and cancels pending retries.

### Connection failures

Login and token refresh requests have a ten-second timeout. Router automation requests wait for their result as the work can involve multiple routers. Connection errors and malformed responses are reported through the normalized API contract. General errors can be read in a scrollable dialog, and form validation can be shown below the corresponding fields. If a list request fails because the API is unreachable or returns malformed data, the list clears stale data and can be reloaded with pull-to-refresh. The router panel offers a retry that creates a new administration session when opening or navigating the panel fails.

## Tech Stack

The application uses Expo SDK 58, React 19.3.0 and React Native 0.88.2. Native package versions follow the Expo SDK compatibility matrix. Android builds compile and target API 37, configured through `expo-build-properties` in `app.json`.

- React Native and Expo
- Expo Router and React Navigation
- TypeScript
- Axios
- React Hook Form
- Expo SecureStore
- pnpm
- Jest

## Installation

### Prerequisites

- Node.js 22.13+ or 24.3+ within their respective LTS release lines
- pnpm 12.31.0, as pinned in `package.json`
- An Android/iOS device or emulator supported by Expo
- A running compatible backend API

### Setup

```bash
git clone <repository-url>
cd mac-filter
pnpm install
pnpm start
```

Configure the API URL in `.env`:

```env
EXPO_PUBLIC_API_URL=http://<api-host>:<port>
```

The API must be reachable from the device running the application. Avoid committing real local addresses, credentials or tokens.

After upgrading Expo SDK, regenerate generated native projects with `pnpm exec expo prebuild --no-install` before building with Gradle or Xcode. SDK 58's Android project uses Gradle 9.4.1 and the AGP 9 compatibility settings supplied by the template. Preserve local native customizations when regenerating these projects.

On Android 17, React Native debug builds declare local-network access and Expo requests it for the Metro development server. Release builds do not declare this permission.

## Project Structure

```text
src/
├── app/
│   ├── _layout.tsx
│   ├── index.tsx
│   ├── access-router.tsx
│   ├── mac-filter.tsx
│   ├── failed-device-operations.tsx
│   └── tab-nav-screens/
│       ├── _layout.tsx
│       ├── add.tsx
│       ├── index.tsx
│       └── edit.tsx
├── components/
│   ├── api-error-dialog.tsx
│   ├── operations-provider.tsx
│   └── user-menu.tsx
├── styles/
│   ├── app/
│   ├── components/
│   └── tab-nav-screens/
├── ui/
│   └── loading-manager.ts
├── types/
└── utils/
    ├── storage/
    │   ├── impl/
    │   │   └── secure-store.ts
    │   └── storage.ts
    ├── api/
    │   ├── api-client.ts
    │   └── impl/axios-api-client.ts
    ├── auth/
    │   ├── auth-manager.ts
    │   └── impl/token-auth-manager.ts
    └── ui-utils.ts
```

Route screens live under `src/app` and can own their state, effects and screen-specific components. Shared components live under `src/components`. API and authentication interfaces live alongside their `impl` folders under `src/utils`, with dependency contracts under `src/types/api` and `src/types/auth`. `LoadingManager` lives under `src/ui`. Behavior interfaces document public methods, while their concrete implementations retain class-level documentation. State and dependency types live under `src/types`. Static styles are organized by application area under `src/styles`. See [the project conventions](ai-context.md) for declaration order and review practices.

## Key Decisions

- **Normalized API contract:** consumers work with a discriminated `ApiResponse<T>` instead of Axios-specific response and error types.
- **Centralized session ownership.** `AuthManager` owns token persistence, interceptor replacement and authentication state transitions.
- **Secure persistence.** Access and refresh tokens are stored through a generic storage interface backed by Expo SecureStore.
- **Backend-led validation:** server errors are mapped to form fields while definitive validation and business rules remain in the API.
- **Version-based socket synchronization:** notifications compare server and local versions before refreshing changed resources through their regular HTTP endpoints.
- **Local QR generation:** Wi-Fi credentials are encoded on-device and are not sent to an external QR service.
- **Direct router access:** a WebView is available for operations that are not automated by the API.

## Design Principles

- Keep components focused on presentation and user interaction.
- Reuse controls and workflows where they are genuinely shared.
- Keep feature-specific composition close to its consumer.
- Prefer explicit responsibilities over premature abstraction.
- Treat the backend as the source of truth.
- Keep infrastructure replaceable and straightforward to test.

## License

This project is licensed under the [MIT License](LICENSE).

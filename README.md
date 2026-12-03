# SmartDHP — Connected Healthcare

SmartDHP is a React frontend for connecting patients, doctors, and administrators in one healthcare workspace. It supports recorded health readings, prescription information, care-team relationships, and real-time conversations. It does not replace professional medical advice.

## Implemented features

- **Patients:** health reading history and CRUD, optional blood pressure/glucose measurements, medication CRUD with server creation dates, Available Doctors and My Doctors, doctor linking/removal, chat, notifications, profile editing, and profile picture upload/removal.
- **Doctors:** connected patient directory, patient details with read-only readings and medications, patient removal, patient chat, notifications, profile editing, and profile picture upload/removal.
- **Admins:** dashboard statistics, doctor approval/rejection and certificate review, doctor creation, user management, connection removal, audit logs, notifications, and profile management.
- **Public account flows:** patient/doctor registration, login, confirmation-email resend, certificate resubmission, reset-code requests, and password reset.
- Shared responsive MUI navigation, dashboard light/dark mode, three-second temporary feedback, persistent loading/error states, and role-protected routes.

**Deferred:** AI Predictions and Patient Alerts remain placeholders. No HealthAnalysis integration, AI-generated recommendations, or new medical risk classification is implemented. Task 08 has not started.

## Technology

React 19, Vite 8, Material UI/Emotion and MUI X Charts, React Router, Axios, TanStack React Query, React Hook Form, Yup, and Microsoft SignalR. Refer to `package.json` and `package-lock.json` for installed versions.

The current authentication store uses `useSyncExternalStore`; it is not a separate copy of server data in Zustand. React Query manages server state, while forms and local dialogs use React Hook Form and component state.

## Setup

Node.js 24 and npm are the tested environment. From the repository root:

```sh
npm ci
npm run dev
```

Configure the public `VITE_BASE_URL` variable in `.env` or an ignored `.env.local`. Obtain the correct API base URL, ending in `/api`, from the backend team. Restart Vite after changing it.

Vite exposes `VITE_*` variables in the browser bundle. Never put passwords, private keys, tokens, or other secrets in these variables. The currently tracked `.env` contains public API configuration, not a secret store.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite development server |
| `npm run build` | Production output in `dist/` |
| `npm run preview` | Local preview of an existing production build |
| `npm run lint` | ESLint |
| `npm test` | Complete Node test suite |
| `npm run test:browser` | Complete headless browser regression |
| `npm audit --omit=dev` | Production dependency audit |
| `npm audit` | Full dependency audit, including development tooling |

Production hosting must serve `index.html` for frontend routes, including direct dashboard URLs. Configure this in the chosen host; this repository does not document a confirmed public deployment URL.

## Browser and focused tests

Browser tests require Chrome or Edge, or the `CHROME_PATH` environment variable pointing to a compatible browser executable. The existing CDP harness intercepts external HTTP requests and uses synthetic accounts, medical records, and SignalR events. Do not substitute production credentials or real patient data.

```sh
node --test tests/auth.test.mjs tests/security.test.mjs tests/query-client.test.mjs
node --test tests/notification-recovery.test.mjs
npm run test:browser -- --registration-only
npm run test:browser -- --notifications-only
npm run test:browser -- --notification-pagination-only
npm run test:browser -- --readings-pagination-only
npm run test:browser -- --dashboard-only
npm run test:browser -- --connections-only
npm run test:browser -- --medications-only
npm run test:browser -- --chat-only
npm run test:browser -- --polish-only
```

The polish suite checks six viewport widths and both dashboard themes, and writes synthetic screenshots/findings under the operating system temporary directory `smartdhp-task07-visual`. Public authentication pages preserve their existing light design. These checks are not a complete accessibility or WCAG audit.

For production chunk loading and direct-route checks, build first, then run:

```sh
npm run build
npm run test:browser -- --production-only
```

Optional existing screenshot comparisons use `REFACTOR_SNAPSHOTS` and `REFACTOR_COMPARE=1` with matching browser/font conditions. External fonts are blocked in mocked tests, so screenshots show font-failure layout behavior rather than production font fidelity.

## Project structure

| Location | Responsibility |
| --- | --- |
| `src/router.jsx` | Public and role-protected routes, including safe page-load errors |
| `src/pages/LazyPages.jsx` | Lazy page/layout imports; protected components render after the route guard |
| `src/layouts/` | Shared authentication and role dashboard layouts |
| `src/pages/` | Authentication, dashboards, readings, medications, directories, profiles, and chat UI |
| `src/components/` | Shared navigation, feedback, loading, profile picture, and presentation components |
| `src/hooks/` | React Query fetching, mutations, invalidation, and connection subscriptions |
| `src/api/` | Shared authenticated Axios client and existing API helpers |
| `src/auth/` | Session lifecycle, JWT parsing, login errors, and route protection |
| `src/services/` | SignalR lifecycle, cache synchronization, timestamps, and reading/medication utilities |
| `src/validations/` | Yup schemas |
| `src/config/` | MUI theme, authentication colors, and role navigation |
| `tests/` | Node regressions and synthetic fixtures |
| `scripts/` | Existing browser harness and focused scenarios |
| `docs/authentication.md` | Additional authentication reference; current source is authoritative |

## Authentication and cache isolation

The Axios client reuses the configured API base URL and attaches the current JWT Bearer token to authenticated requests. Public-auth requests omit that header. Login requires the confirmed success/token contract and checks JWT structure, expiry, and role claims. Frontend parsing does not cryptographically verify a JWT signature; the backend must do that.

Access and refresh tokens are stored in localStorage under the existing contract. This permits refresh restoration but exposes them to JavaScript if XSS occurs. No HttpOnly-cookie migration is implemented.

Requests and refreshes are tied to a session version. Concurrent 401s share a refresh for that session, retries are bounded, and obsolete requests cannot replay under another account or publish successful responses into the new session. Logout and account changes clear the shared query cache. HTTP 403 preserves the authenticated role while showing the access-denied screen.

Sensitive query keys include the session version and patient ID where appropriate. Admin list placeholders remain within their session. Removing a doctor-patient connection resets affected medical caches immediately, including active observers; renewed requests must pass backend authorization. Mutation success invalidates related existing queries without reloading the application.

## SignalR and server-state synchronization

Chat and notification hubs are derived from the configured API host at `/hubs/chat` and `/hubs/notifications`. Token factories use the current authenticated session. Listeners are attached before startup and removed when the session or consumers end. Previous-session events are ignored.

Notification startup allows the initial attempt plus three delayed retries at 1, 3, and 5 seconds. Attempts share one connection, stop after the limit, and are canceled on logout/unmount. Successful initial recovery triggers existing query synchronization. Established-connection automatic reconnection remains supported. This is connection recovery, not API polling.

Chat retains dynamic conversation IDs, message history, sending, receiving, and read receipts. Notifications retain cursor precision, infinite pagination, and authoritative unread counts. The existing authenticated unread-count refresh interval remains unchanged; no new polling was added.

Reading history remains paginated. Dashboard statistics cover the complete supported 30-day window, with a maximum of 50 requests and an explicit error instead of incomplete statistics. Medication creation dates come from the backend; editing does not fabricate a new creation date.

## Backend documentation and limitations

**API documentation link:** pending a confirmed URL from the backend team. No Swagger/deployment URL is assumed.

The following contracts still require backend confirmation:

1. Patient gender serialization.
2. Admin doctor-status serialization.
3. Available Doctors response wrapper.
4. Patient Profile response wrapper.
5. Legacy medication endpoint ownership.
6. Email-confirmation ownership.
7. Missing Admin endpoint documentation.

Working integrations are preserved while these questions remain open. Synthetic frontend tests do not prove server-side JWT verification, account approval enforcement, record ownership, revocation, certificate access, upload content validation, or SignalR group authorization. These require an authorized backend test environment. SignalR transports can use access-token query parameters; backend/proxy logs must redact them.

Existing browser-side file MIME/size validation is usability protection, not proof of secure server uploads. Known account/business error messages must be safe for display and contain no internal diagnostics.

The Task 06 production dependency audit reported zero vulnerabilities; seven moderate findings remained in the development-only ESLint/minimatch chain. Re-run the audits for current results. No forced or major dependency upgrades are part of Task 07.

## Performance and presentation

Pages and role layouts load on demand using React lazy/Suspense. Existing role guards remain outside protected lazy layouts, and page-level loading indicators preserve the dashboard shell. A failed page import has a safe reload/login screen without exposing an error stack.

Charts remain page-specific. Build measurements compare total JavaScript, initial HTML module dependencies, largest chunks, and gzip sizes; smaller initial downloads do not by themselves establish a measured runtime speed improvement.

# TEYNEX AI Chat — implementation plan for real login and file storage

## Current state and scope

The Webdev project configuration is revision 3. Managed `server` and `database` capabilities are enabled and applied; the project receives the platform's database, OAuth, and service API environment variables. The existing Vite `build` declaration remains, and `publishing.auto_publish` is false. This is capability enablement only: it has not added application authentication, database tables, a storage adapter, API routes, or a server deployment. The current `Files` and chat upload adapter remains a demo. The public site has not been republished.

The requested next work is to implement Manus account login and application-level user/project authorization, then connect Files and chat attachments to managed object storage. Preserve the chat-first UI, separate Code/Design/workspace routes, compact input toolbar, colors, and responsive behavior. Do not migrate unrelated chat/provider/admin demo data or add unrelated AI services.

## Implementation approach

Keep React/Vite as the browser application and add a small Node.js 22 + TypeScript API service. Use an Express HTTP layer, the managed MySQL-compatible `DATABASE_URL` through a server-only driver, and committed, repeatable SQL migrations. Add only the server/runtime dependencies required for auth, database access, multipart upload limits, and production serving; update and commit the npm lockfile and install policy. The private API credential, OAuth exchange, database DSN, and session-signing operations stay server-side.

Develop against the already enabled managed database, noting that it is shared by Cloud development and production. Migrations and writes will touch the same durable data; use additive schema migrations with a migration history, never test with destructive resets, and run only versioned unapplied migrations. Do not claim that enabling the database created application tables.

### Authentication and application authorization

Use Manus OAuth as the sign-in provider. The existing login UI becomes a real “Continue with Manus” flow; do not implement email/password or pretend that Register/Forgot/Reset forms work. Those old routes should offer the supported Manus sign-in or safely redirect to it. Fetch the current user from the server before showing the authenticated workspace; leave logged-out users signed out and guard protected pages and every protected API independently.

The browser starts sign-in using its actual `window.location.origin` and a fixed callback path such as `/api/auth/callback`. The server validates allowed origins, generates a one-use nonce, binds it to a short-lived HttpOnly state cookie, and places the callback URI and nonce in OAuth state. The callback fails closed on state/nonce mismatch, exchanges the authorization code and fetches identity through the server using `MANUS_PROJECT_ID` and `MANUS_OAUTH_API_URL`, then redirects only to a fixed in-app path. Never trust an arbitrary return URL or a guessed internal request host.

Upsert users by the stable Manus `openId`; obtain name/email only from the identity response. Issue and validate the app session in the exact `webdev_app_session` cookie required by Preview. Verify the HS256 JWT, expiry and matching `appId` using `MANUS_JWT_SECRET` and `MANUS_PROJECT_ID`; resolve the current account and role from the database on authenticated requests. Use `HttpOnly; Secure; SameSite=None; Path=/` so the application session is eligible in cross-site HTTPS Preview; do not infer cookie security from `NODE_ENV` or the internal HTTP connection. Add logout, origin/CSRF checks for state-changing operations, and safe session clearing. Do not use a fake Preview user or disable checks in development.

New accounts default to the least-privileged `user` role. Never make the first person to sign in an administrator. Any owner/admin bootstrap or role change must be a separately controlled, audited operation; existing mock Admin screens do not become privileged server APIs by virtue of being present in the UI.

### Persistent uploads and file access

Replace the mock upload adapter with authenticated API calls. Keep the existing 25 MB UI limit and enforce it again on actual server-received bytes, along with request/content-type limits, safe names, allowed file types, ownership, and upload state. The server receives and size-checks a streamed upload (with bounded temporary disk usage), then calls the platform storage presign-PUT endpoint using `MANUS_API_URL` and the server-only `MANUS_API_KEY`, transfers the bytes to the returned object URL, and removes its temporary copy. Do not expose the platform API key, storage key, signed URL, or stable storage URL to browser code. Return only an opaque application file ID and safe metadata.

Persist ownership and file metadata in application tables: users; user-owned projects (or an explicit project membership/ownership table); and files with an opaque ID, owner, optional project, random object key, original display name, detected media type, byte size, upload status, timestamps, and soft-delete timestamp. The API must verify that the authenticated user owns the file and project for list, attach, read, and mutation operations; use non-enumerable IDs and return a not-found response for another user's records. Keep the Files page and chat composer on this same authorized adapter, display real upload progress/status, and never report a mock upload as persisted.

For downloads, use the authenticated file ID. The server checks session and ownership, requests a short-lived storage GET URL, fetches and streams the bytes through the API, and sets safe content-disposition, content-type, and `X-Content-Type-Options: nosniff` headers. Do not return temporary signed URLs or stable `/manus-storage/<key>` URLs to the client. Add pagination and project filters to file listing and make soft deletion remove a file from application listings/attachments.

**Storage limits that must remain explicit:** the documented runtime storage API supports presigned PUT/GET but no object listing or deletion. Application delete therefore means metadata soft-delete only; it must not claim physical erasure. The platform's stable `/manus-storage/<key>` address is a separate project asset route and its per-user ACL behavior is not established by the available contract. Before promising strict private-object protection, verify that direct stable URLs cannot bypass the app's file authorization. If they are anonymously readable, keep those URLs/keys undisclosed and add server-side encryption with a separately protected encryption key, or choose an object service with private ACLs, before accepting sensitive files. Do not imply that random keys or the login gate alone prove storage-level privacy.

### Routing, development, and deployment

Use an API prefix such as `/api/auth/*` and `/api/files/*`; do not claim the platform-reserved `/manus-oauth/*` callback namespace. Keep the fixed public route manifest synchronized with the HashRouter pages. During Cloud Preview, run the Vite dev server on configured port 3000 and the API on a separate local port; configure Vite to proxy relative `/api` requests to that API, with both processes loading the latest project environment. Keep all browser requests relative so Preview's proxy works.

For production use a hybrid deployment: retain the existing self-contained Vite `build` output (`dist`), add a committed root `Dockerfile` for the API container, declare `deploy.healthPath` (for example `/_app/health`), and configure ordered published request routes so `/api/*` and the health path reach the server while the SPA/static catch-all reaches static output. The health endpoint returns an unauthenticated 2xx response. The container must honor `PORT`, install the pinned Node/npm dependencies from the committed lockfile, and keep private values out of its image/build. Storage objects and durable metadata remain in managed storage/DB, not the ephemeral container filesystem.

Do not configure deployment, create migrations, publish, or turn on auto-publish as part of this planning step. Before any public release, complete the real Preview OAuth/file flow and authorization review, add the deployment contract and Dockerfile, checkpoint the code, then get the user's explicit confirmation to publish.

## Design decisions

- **Design movement:** Manus task-composer influence with a distinct TEYNEX identity and restrained productivity UI.
- **Core principles:** task entry stays primary; controls sit beside the task; account/project/file context is explicit; avoid decorative noise and false capability claims.
- **Color philosophy:** calm neutral dark/light surfaces with the existing blue accent reserved for focus, model, and active tool states.
- **Layout paradigm:** retain the existing left workspace navigation; place the compact Chat/project strip above and separate from the message field; protect authenticated routes without changing chat-first hierarchy; keep Code as a split workspace and adapt its panels on mobile.
- **Signature elements:** TEYNEX T mark; compact rounded composer; clear project/file ownership labels and subtle blue state accents.
- **Interaction philosophy:** sign-in is explicit; protected file actions require an active session and ownership check; uploads show verified progress and errors; suggestions remain compact; destructive-looking delete actions are labelled as reversible soft deletion while physical purge is unavailable.
- **Animation:** preserve restrained existing transitions, honor reduced-motion settings, and avoid decorative movement in auth/upload states.
- **Typography:** existing Inter/system sans for UI and a monospace face for code; maintain readable input sizing and clear status hierarchy.
- **Brand essence:** a calm AI workspace that moves from conversation into focused work; clear, capable, measured.
- **Brand voice:** concise and transparent. Example lines: “Continue with Manus” and “Files stay attached to your account and project.”
- **Wordmark & logo:** preserve the existing TEYNEX wordmark, T mark, and favicon.
- **Signature brand color:** preserve TEYNEX’s existing blue accent.

## Project structure

- `src/App.tsx` and `src/auth/`: route guards, auth/session context, Manus OAuth start and signed-in state.
- `src/components/chat/ChatComposer.tsx`, `src/components/files/`, `src/pages/WorkspacePages.tsx`: existing UI connected to the authenticated file API.
- `src/lib/services.ts`: replace the mock upload adapter with the real relative `/api/files` client; keep server credentials out of this module.
- `server/src/`: OAuth/session middleware, file/project authorization, upload streaming and platform-storage client, health route.
- `server/migrations/`: versioned additive MySQL schema and migration history.
- `Dockerfile`: API container build/start; `vite.config.ts`: Preview `/api` proxy; package manifest/lockfile: pinned server dependencies.
- `public/manus-routes.json`: public HashRouter page manifest; API endpoints are not page routes.
- `dist/`: existing browser-only Vite build output for the hybrid static portion.

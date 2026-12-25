# Bring Your Own Storage (BYOS) Implementation Plan

> **For agentic workers:** Follow the implementation tasks in order. The current authorized execution is native implementation in this session. Keep each provider behind the same adapter contract and do not simulate a successful connection when provider credentials or persistence are unavailable.

**Goal:** Add an optional, secure storage area for Google Drive, OneDrive, and Dropbox so a person can connect a provider and explicitly save a copy of a Tata Dransfer transfer there.

**Architecture:** Keep peer-to-peer file transfer as the default. Add a storage connector page and a persistent bottom-dock entry; after a transfer, an explicit “Save a copy” action uploads directly from the browser to the chosen provider. An Express backend owns OAuth state, token refresh, upload-session creation, and metadata, while a managed PostgreSQL store and KMS-backed envelope encryption protect connector state. The server must not proxy or persist file bytes.

**Tech Stack:** Existing React, TypeScript, Vite, Express, and Node.js; managed PostgreSQL; provider OAuth 2.0 authorization-code flow with PKCE; provider resumable-upload APIs; a managed KMS/secret manager for token encryption.

**Spec:** This document’s product, architecture, interface, data, and security sections are the specification for the implementation tasks below.

## Global Constraints

- Direct device-to-device transfer remains the default and does not become a cloud upload when a provider is connected.
- Connecting a provider does not publish a file or create a public share link.
- A cloud copy is created only after the user chooses the provider and destination.
- Keep provider scopes as narrow as each provider permits; never request all-file access only for convenience.
- Refresh tokens and OAuth transaction secrets must remain server-side. Short-lived upload capabilities may exist in browser memory only when the provider requires them; never put tokens in `localStorage`, logs, analytics, client URLs, or error messages.
- The transfer server never receives peer-to-peer file bytes. For an explicit cloud copy, the browser sends bytes to the chosen provider’s upload endpoint.
- Never display a connected or saved state until the provider confirms it.
- The product has no Tata account system. A connector belongs to the current browser session and must be reconnectable after its session is lost.
- A provider’s available quota is the user’s quota. Tata Dransfer cannot promise one terabyte of provider capacity.
- The CPX survey policy is separate from BYOS. Do not silently skip, add, or change survey requirements when storage is connected.
- Do not add a Python or Rust service to the initial implementation. The workload is OAuth and remote API I/O; direct browser uploads avoid a file-streaming bottleneck in the server. Reconsider Rust only if production measurements show a server-side bottleneck.

## Current Codebase Constraints

- `server.ts` is a small Express/Vite server with `/api/health` and the existing WebSocket signalling service.
- There is no application identity, database, OAuth client configuration, token vault, or cloud provider adapter.
- The existing transfer page and session chat/call UI live under `Sender`, `Receiver`, and `ChatRoom`; unmounting those during a session closes the WebRTC session.
- The app currently sends file bytes over WebRTC and does not store them. BYOS must be an explicit, separate copy operation.
- No Google, Microsoft, or Dropbox OAuth credentials, managed database, or KMS key are currently configured in this workspace.

## First Delivery in This Session

- The Home page explains optional cloud copies and links to Storage.
- The Storage page renders provider readiness from `GET /api/storage/providers`, with a truthful setup-required state and no simulated connected account.
- The bottom dock has a Storage item before and during connected sessions. During a transfer session it opens as an overlay so the WebRTC room remains mounted.
- `server.ts` exposes the status-only provider endpoint. Live OAuth, token persistence, provider uploads, and Save a copy after transfer remain gated on the provider app registrations, managed PostgreSQL, and KMS configuration listed below.

## Product and UX Specification

### Home page

- Add a low-pressure section titled **Your storage, when you want it**.
- Explain that direct device-to-device transfer remains available without connecting storage.
- List Google Drive, OneDrive, and Dropbox by name and provide one **Connect storage** action that opens the Storage page.
- Describe cloud saving as an optional copy. Do not imply that a file is already backed up or that connecting an account automatically moves files.

### Bottom dock

- Before a transfer session: Home, Send, Receive, Storage.
- During a connected session: Home, Chat, Audio, Video, Storage.
- Opening Storage during a connected transfer must not unmount `ChatRoom` or disconnect the WebRTC peer. Render Storage as an overlay/panel above the active session; closing it returns to the previous session mode.
- Keep the dock slider responsive and respect reduced-motion preferences.

### Storage page

- Header: **Your storage**. Explain that connecting an account does not move files.
- Provider rows/cards: Google Drive, OneDrive, Dropbox. Each card displays one real state: Not configured, Not connected, Connected, Needs reconnect, or temporarily unavailable.
- While server configuration is absent, show **Setup required** and the exact missing category (provider OAuth app or secure persistence). Do not show a fake Connect success.
- Once configured, Connect starts the provider OAuth flow; Connected displays the provider account label and a Disconnect control.
- The first release saves to a private Tata Dransfer folder where each provider permits it. Do not create public share links.
- After a file transfer completes, expose **Save a copy**. Require provider and destination selection before upload; show size, provider, progress, retry/cancel, quota errors, and a confirmed completion state.
- Give the user a clear warning that the cloud provider receives the copy and consumes its quota.
- Include keyboard focus, loading, empty, network error, OAuth cancel, revoked permission, expired session, quota exceeded, retryable upload failure, and success states.

## System Architecture

```mermaid
flowchart LR
  B[Browser UI] -->|P2P file transfer| P[Other device]
  B -->|OAuth redirect / PKCE| E[Express BYOS API]
  E <--> DB[(Managed PostgreSQL)]
  E <--> KMS[Managed KMS / Secret Manager]
  E -->|Create or refresh upload session| G[Drive / OneDrive / Dropbox]
  B -->|File bytes, resumable chunks| G
  E -->|Upload state only| B
```

### Responsibilities

- **React UI:** connector state, provider selection, destination choice, upload progress, retry/cancel, and clear copy about the cloud copy.
- **Express BYOS API:** OAuth start/callback/state validation, token refresh, provider adapter calls, upload-session coordination, connection deletion, rate limits, and safe status responses.
- **PostgreSQL:** opaque browser connector session, provider connection metadata, OAuth transaction state, and upload job state. No file bytes.
- **KMS/secret manager:** envelope encryption for provider refresh tokens and OAuth transaction secrets. Rotation must support decrypting existing ciphertext while new writes use the active key.
- **Provider adapters:** translate the stable internal contract to provider-specific OAuth scopes, folder resolution, resumable upload, status, cancellation, and revoke behavior.
- **Browser-to-provider upload:** chunk file bytes directly to a provider upload session. The Express server is not a file proxy and does not write received bytes to disk. Provider-specific upload capabilities are treated as bearer secrets: return only the minimum capability needed for the active upload, keep it in memory, and discard it after completion or cancellation.

### Identity model

- Set a random opaque `td_storage_session` cookie on the first storage-page request. Use `HttpOnly`, `Secure` in production, `SameSite=Lax`, path `/`, and a bounded lifetime.
- Store only a one-way hash of the cookie session identifier in PostgreSQL. Do not add a Tata username/password account to enable BYOS.
- Scope each connection to the browser session that authorized it. A cleared cookie means the user must reconnect; document this in the UI.
- Never identify a storage account using a user-editable display name. Use the provider’s stable subject/account ID from the validated OAuth response.

### Provider scope policy

- **Google Drive:** start with the narrow `drive.file` scope and a user-selected/app-created destination. Avoid broad `drive` access unless a later, reviewed feature proves it is needed; Google marks broad Drive access as restricted and may require verification/security review. [Google Drive scope guidance](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- **OneDrive:** start with personal Microsoft accounts and the app-folder permission where supported. `Files.ReadWrite.AppFolder` is personal-account-only; broader `Files.ReadWrite` has access to the signed-in user’s files. Add work/school accounts only after a separate permission and consent review. [Microsoft OneDrive permission reference](https://learn.microsoft.com/en-us/onedrive/developer/rest-api/concepts/permissions_reference?view=odsp-graph-online)
- **Dropbox:** use App Folder access and only the content-write and metadata scopes required for the selected flow. Avoid Full Dropbox access for a feature that creates private copies in an app-owned folder. [Dropbox OAuth guide](https://developers.dropbox.com/oauth-guide)
- Each provider’s app registration, consent copy, redirect allowlist, verification status, rate limits, and user-data policy must be checked before production launch.

### Provider upload-path constraints

- **Google Drive:** initiate the resumable session server-side with the stored OAuth token, then send the provider-returned session URI to the browser for chunked `PUT` requests. Treat the URI as a secret capability; never log it or accept a client-supplied URI. Google documents resumable session URIs and range-based resume. [Upload guidance](https://developers.google.com/workspace/drive/api/guides/manage-uploads)
- **OneDrive:** create an upload session with Graph server-side, then upload bounded `PUT` ranges to the provider-returned `uploadUrl` from the browser. Treat it as a secret capability and do not send the Graph bearer token to the browser for the byte upload. [Upload session resource](https://learn.microsoft.com/en-us/graph/api/resources/uploadsession?view=graph-rest-1.0)
- **Dropbox:** its content upload-session endpoints require a bearer token with `files.content.write`. The browser must use a short-lived access token in memory for the upload request because Dropbox does not return the same kind of preauthorized upload URL in the documented flow. Keep refresh tokens server-side; return only the short-lived scoped access token for this operation, never persist it client-side, and clear the reference after upload or cancellation. [Upload session start](https://docs.dropboxapi.com/dropbox-api/api-reference/user-endpoints/files/upload-session-start)
- Before enabling any provider, verify browser CORS behavior, allowed headers, resumable-session expiry, provider chunk limits, and retry semantics in a real test tenant. The server must validate provider-returned upload hosts before exposing a URL to the browser, and must never fetch a user-supplied URL.

## End-to-End Flows

### Connect a provider

1. Browser requests `GET /api/storage/providers`; API returns only safe public readiness and current connection summaries.
2. User selects Connect. Browser requests `POST /api/storage/oauth/:provider/start` with CSRF protection.
3. API validates origin/session, creates a one-time state and PKCE verifier, stores their hashes/short-lived transaction metadata, and returns a provider authorization URL.
4. Provider redirects to the exact allowlisted callback. API validates state, expiry, provider, session binding, and authorization response before exchanging the code.
5. API validates provider identity and granted scopes, encrypts refresh/access token material through KMS, persists the connection, and redirects to `/storage?connected=:provider` with a non-sensitive result.
6. UI reloads provider status from the API. No success is shown before persistence succeeds.

### Save a transfer copy

1. User completes a P2P transfer. The app shows **Save a copy** on the completed file.
2. User selects a connected provider and a private destination. UI displays file name, byte size, provider account, and a cloud-copy disclosure.
3. API validates session ownership, provider connection, size, allowed destination, quota/space hints where available, and idempotency key. It creates a provider upload session and durable upload-job record. For Dropbox only, it also returns a short-lived access token with the upload scope.
4. Browser streams bounded chunks directly from the local received file to the provider upload session. Never read an entire large file into a second in-memory buffer. Dropbox’s short-lived access token is held only in memory and sent only in the provider Authorization header.
5. API/provider confirms completion; UI displays Saved only after a provider file ID/metadata confirmation. Persist only provider file ID, byte size, status, and minimal required metadata.
6. On retryable error, resume the provider session if valid; otherwise create a new session and ask the user to reselect the local file if the browser no longer has it. Do not silently restart a full large upload.

### Disconnect/revoked access

- Disconnect revokes the provider token when supported, deletes/cryptographically erases stored token material, and leaves already saved files in the user’s cloud.
- A provider `401` refreshes once under a per-connection lock. If refresh fails, mark Needs reconnect and ask the user to authorize again.
- A provider revocation webhook or detected invalid grant marks the connection revoked; never keep retrying invalid credentials.

## API Contract

```text
GET    /api/storage/providers
POST   /api/storage/oauth/:provider/start
GET    /api/storage/oauth/:provider/callback
DELETE /api/storage/connections/:provider
POST   /api/storage/uploads
GET    /api/storage/uploads/:uploadId
POST   /api/storage/uploads/:uploadId/complete
POST   /api/storage/uploads/:uploadId/cancel
```

- `:provider` is exactly `google-drive`, `one-drive`, or `dropbox`; reject any other value.
- Every response uses a versioned JSON envelope: `{ data, error, requestId }`; provider errors are mapped to stable, non-secret app codes.
- `POST /api/storage/uploads` requires an idempotency key and accepts only provider ID, safe file name, byte size, optional checksum, and destination handle. It never accepts file bytes.
- The upload-create response returns an upload ID, provider-specific chunk rules, expiry, and an opaque provider upload capability. Only Dropbox may receive an ephemeral scoped access token in the response; redact the token from browser telemetry and clear it from memory after the operation. Do not persist access tokens with the upload job.
- Upload state is one of `created`, `uploading`, `verifying`, `saved`, `retryable_error`, `needs_reselect`, `cancelled`, or `failed`.
- Use `Cache-Control: no-store` for connection/status/token-related routes.
- Enforce same-origin requests, CSRF token on mutation routes, strict JSON content type, request-size limits, and a provider allowlist.

## Persistence Model

### `storage_connections`

- `id UUID PRIMARY KEY`
- `browser_session_hash BYTEA NOT NULL`
- `provider TEXT NOT NULL CHECK (...)`
- `provider_subject TEXT NOT NULL`
- `account_label TEXT NULL`
- `granted_scopes TEXT[] NOT NULL`
- `access_token_ciphertext BYTEA NULL`
- `refresh_token_ciphertext BYTEA NOT NULL`
- `encryption_key_version TEXT NOT NULL`
- `access_expires_at TIMESTAMPTZ NULL`
- `state TEXT NOT NULL CHECK (...)`
- `created_at`, `updated_at`, `last_used_at TIMESTAMPTZ NOT NULL`
- Unique: `(browser_session_hash, provider, provider_subject)`; index active connections by browser session and provider.

### `storage_oauth_transactions`

- `state_hash BYTEA PRIMARY KEY`, `browser_session_hash BYTEA NOT NULL`, `provider TEXT NOT NULL`, `pkce_verifier_ciphertext BYTEA NOT NULL`, `nonce_hash BYTEA NOT NULL`, `expires_at TIMESTAMPTZ NOT NULL`, `created_at TIMESTAMPTZ NOT NULL`.
- Delete on successful callback, failure, or expiry. State is single-use and expires after 10 minutes.

### `storage_uploads`

- `id UUID PRIMARY KEY`, `connection_id UUID REFERENCES storage_connections`, `idempotency_key TEXT NOT NULL`, `provider_file_id TEXT NULL`, `provider_session_ref_ciphertext BYTEA NULL`, `file_name_ciphertext BYTEA NOT NULL`, `byte_size BIGINT NOT NULL CHECK (byte_size >= 0)`, `checksum TEXT NULL`, `state TEXT NOT NULL CHECK (...)`, `attempt INTEGER NOT NULL DEFAULT 0`, `last_error_code TEXT NULL`, `created_at`, `updated_at`, `completed_at TIMESTAMPTZ NULL`.
- Unique: `(connection_id, idempotency_key)`. Do not store file contents. Use a TTL cleanup job for expired upload sessions and cancelled jobs.

## Security, Reliability, and Performance

- OAuth authorization-code flow with PKCE, one-time state, fixed redirect URIs, exact callback allowlist, and strict session binding.
- Keep refresh tokens server-side. Encrypt them with envelope encryption; store the KMS key version with ciphertext and rotate keys without exposing cleartext in migration logs. The Dropbox upload path is the narrow exception for a short-lived access token in browser memory; it must have only the content-write scope, must never be persisted, and must be cleared after the request lifecycle.
- Never log authorization codes, tokens, PKCE verifiers, upload URLs, file contents, or raw provider errors. Log request IDs and stable provider error codes only.
- Add CSP, dependency review, output escaping, rate limits per session/provider, account-connect throttles, and a bounded number of concurrent upload sessions.
- Validate byte sizes as safe integers, cap request bodies to metadata only, validate provider folder IDs as opaque identifiers, and reject URL input from the client to prevent SSRF.
- Upload using provider-specific resumable sessions and bounded chunk sizes. Respect provider `Retry-After`, exponential backoff with jitter, and cancellation; never busy-loop.
- Persist job state before telling the UI an upload started. Use idempotency to make retries safe. Confirm final provider metadata before success.
- Use distributed/per-connection refresh locks so two uploads do not race refresh-token rotation.
- Add metrics for OAuth outcomes, upload duration/throughput, retries, provider throttling, quota errors, and connection revocation. Metrics must not include names, account emails, or file identifiers.
- The app’s own database stores tokens and minimal metadata, not content. User cloud quota is authoritative; report quota failures without suggesting the file was saved.

## Deployment Configuration

Production requires managed PostgreSQL and a managed KMS/secret manager, plus these environment variables (never commit values):

- `APP_ORIGIN`
- `DATABASE_URL`
- `SESSION_SECRET`
- `TOKEN_KMS_KEY_ID` (or provider-specific KMS key reference)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
- `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_REDIRECT_URI`, `MICROSOFT_TENANT=consumers`
- `DROPBOX_APP_KEY`, `DROPBOX_APP_SECRET`, `DROPBOX_REDIRECT_URI`

Readiness must identify which integration is missing without returning or logging secret values. Use separate OAuth apps, database schemas, keys, and callback hosts for development/staging/production.

## Python and Rust Decision

The initial design stays in TypeScript/Node because the existing API is Express and the work is provider OAuth and network-bound API orchestration. Upload bytes go directly from browser to storage provider, so a Rust server does not speed up the hot path. Python would add a second runtime without an analytics or worker workload that justifies it. If later measurements justify a server-side streaming proxy, benchmark it first and consider a small Rust worker only if it solves a measured CPU, memory, or throughput limit. Do not build that proxy by default.

## Implementation Tasks

### Task 1: Product copy and home/storage navigation

**Files:** `src/App.tsx`, `src/components/Home.tsx`, `src/components/Storage.tsx`, `src/index.css`

- [x] Add the Storage route and dock item in pre-transfer and connected-session contexts.
- [x] Preserve the mounted `Sender`/`Receiver`/`ChatRoom` while Storage is open during a connected session.
- [x] Add the Home storage section and provider names with an optional Connect storage action.
- [x] Add the Storage page’s loading, setup-required, unavailable, and error states.
- [x] Implement the overlay’s Escape handling, focus return, and focus containment.
- [ ] Verify the five-item session dock at the mobile breakpoint in a connected WebRTC session.

### Task 2: Backend readiness and API contract

**Files:** `server.ts`, `src/lib/storageApi.ts`, `src/components/Storage.tsx`, `tests/storageApi.test.ts`

- [x] Add `GET /api/storage/providers` returning only public provider capability state.
- [x] Add typed client parsing and network/error handling; never assume a provider is connected.
- [x] Test setup-required configuration, malformed provider payloads, and server unavailability.
- [ ] Add request timeout and abort behavior to the client contract.

### Task 3: OAuth identity and persistence

**Files:** `server/storage/*`, `server/storage/migrations/*`, `src/lib/storageApi.ts`, `tests/storageOAuth.test.ts`

- [ ] Add PostgreSQL repositories, opaque browser session, encrypted token vault, migration, and startup readiness checks.
- [ ] Implement OAuth start/callback with PKCE and single-use state for each provider.
- [ ] Test state mismatch/expiry/replay, user denial, missing scopes, token-refresh failure, and session separation.

### Task 4: Provider adapters and save-copy uploads

**Files:** `server/storage/providers/*`, `server/storage/uploads/*`, `src/components/ChatRoom.tsx`, `src/components/Storage.tsx`, `tests/storageUpload.test.ts`

- [ ] Implement Google Drive, OneDrive, and Dropbox adapters behind one typed contract.
- [ ] Create provider resumable sessions, upload directly from browser in bounded chunks, confirm completion, and persist state.
- [ ] Add explicit Save a copy controls for confirmed transfers, provider/destination choice, cancel, retry, and Needs reselect states.
- [ ] Test provider throttling, quota failure, expired session, retry idempotency, cancellation, and wrong-session ownership.

### Task 5: Production hardening and rollout

**Files:** `.env.example`, deployment docs, `README.md`, `tests/e2e/storage.e2e.mjs`

- [ ] Configure production Postgres, KMS, OAuth app verification, exact redirect URIs, CSP, and rate limits.
- [ ] Add two-browser end-to-end tests with provider sandboxes/test tenants and verify private-folder permissions.
- [ ] Run security review and provider approval before enabling live connections. Roll out one provider at a time behind `BYOS_ENABLED`.

## Delivery Status

The first UI and readiness-contract increment is implemented in this workspace. The Home promotion, dock navigation, Storage page, provider status API, typed response validation, truthful setup-required states, and targeted client tests are present. The running local browser was used to verify Home → Storage navigation and the three unavailable provider cards.

The status endpoint intentionally reports `setup_required` for all providers. It does not create OAuth sessions, account connections, cloud copies, or upload jobs. OAuth, secure persistence, provider adapters, post-transfer Save a copy, and production deployment are not implemented yet; they are the next engineering phase and need the provider registrations plus managed Postgres/KMS configuration listed above. Do not mark those flows complete based on this UI increment.

### Engineering decision

Use the existing TypeScript/Express service for the first implementation. No Python or Rust service was added: the server coordinates OAuth and small provider API requests, while file bytes should upload from the browser directly to the chosen provider. This keeps the server out of the byte path and avoids maintaining a second runtime. Revisit only after load tests or production metrics identify a specific CPU, memory, or throughput bottleneck.

## Review Focus

- OAuth callback replay or state mix-up: callback must reject it and remove the transaction.
- User denies consent or grants fewer scopes: show reconnect/permission guidance; never save a false Connected state.
- Refresh-token rotation races: serialize refresh for one connection and persist the newest token atomically.
- Interrupted upload, expired upload URL, quota exhaustion, or browser tab closure: show resumable/reselect state and never claim Saved.
- Storage opened during an active WebRTC session: the peer connection must remain mounted and continue transferring.

## Verification Targets

- `npm run lint`, `npm test`, `npm run build` pass.
- Provider adapter tests use controlled HTTP stubs and do not require real user tokens.
- UI tests cover all provider states, cancel/back behavior, mobile dock layout, and active-session preservation.
- Live provider E2E tests run only in dedicated provider test tenants; never with personal production storage.
- A staged rollout proves OAuth revocation, key rotation, upload retry, quota failure, and deletion of expired upload metadata before enabling every provider.

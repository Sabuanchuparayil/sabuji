# OAuth (PKCE) & password reset

## Google / GitHub (partner login)

- **Authorize (PKCE):** `POST /oauth/google/authorize` and `POST /oauth/github/authorize` (via BFF: `/api/auth/oauth/google/authorize`, `/api/auth/oauth/github/authorize`) with optional JSON `{ "redirectUri": "https://…" }`.
- **Default redirect URIs** (must match the OAuth app configuration):
  - Google: `https://<your-bff-host>/auth/callback/google`
  - GitHub: `https://<your-bff-host>/auth/callback/github`
- **Token exchange:** `POST /oauth/google` / `POST /oauth/github` with `{ "code", "state", "redirectUri" }` — `state` must be the value returned from the authorize step (contains PKCE verifier).
- **Legacy:** If `state` is omitted but `codeVerifier` is sent in the body, the auth service still accepts it for custom clients.
- **Cookie:** Successful BFF OAuth responses set `sabuji_token` like email/password login.

## Password reset links

- Emails use **`#token=...`** (URL fragment) instead of `?token=...` so the token is not sent on the initial HTTP request and is less likely to appear in server logs or referrers.
- The reset page still accepts **`?token=`** for older links.

## Social disconnect: OAuth revoke

- Platforms implement optional `revokeAccess` on `PlatformAdapter` (Meta family, Twitter, LinkedIn, YouTube/GBP via Google revoke, TikTok, Threads, WhatsApp). Bluesky uses app passwords — no token revoke.

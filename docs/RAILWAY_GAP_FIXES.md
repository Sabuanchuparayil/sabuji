# Railway infrastructure fixes (platform gaps)

Run these from your machine with the [Railway CLI](https://docs.railway.app/develop/cli) logged in (`railway login`).

## 1–2. Google Custom Search & YouTube Data API keys (`clients-service`)

- In **Google Cloud Console**, create or verify:
  - **API key** (`AIza…`) for Custom Search API and enable **Custom Search API**.
  - **API key** for **YouTube Data API v3** (can be the same key if both APIs are enabled on the project).
- **Do not** use an OAuth client secret (`GOCSPX-…`) as `GOOGLE_CSE_API_KEY`.

```bash
railway service clients-service
railway variables set GOOGLE_CSE_API_KEY="AIza..."
railway variables set YOUTUBE_DATA_API_KEY="AIza..."
```

## 3. Redis for BullMQ (`social-service`)

Add a Redis plugin/database in the Railway dashboard for **social-service**, or provision Redis and copy its URL.

```bash
railway service social-service
railway variables set REDIS_URL="redis://..."
```

Without `REDIS_URL`, BullMQ falls back to in-process queues (not durable in production).

## 7. Token encryption (`platform-service` + `social-service`)

OAuth tokens are encrypted with AES-256-GCM. **Use the same values on both services** so they can read each other’s payloads.

Generate values (example):

```bash
openssl rand -hex 32   # 64 hex chars → ENCRYPTION_KEY
openssl rand -hex 16   # 32 hex chars → ENCRYPTION_SALT (or use another strong random string)
```

Set on **both** services:

```bash
railway service platform-service
railway variables set ENCRYPTION_KEY="<64-hex-from-openssl>"
railway variables set ENCRYPTION_SALT="<salt>"

railway service social-service
railway variables set ENCRYPTION_KEY="<same-64-hex>"
railway variables set ENCRYPTION_SALT="<same-salt>"
```

**Warning:** Rotating `ENCRYPTION_KEY` invalidates existing encrypted tokens; users will need to reconnect social accounts.

# WhatsApp confirmation for marketing Pulse leads

The floating **Pulse** chatbot on the marketing site asks visitors to send a one-time code (`SABUJI-…`) via WhatsApp. Confirmation is **not** handled in the browser: Meta delivers inbound messages to **social-service**, which calls **clients-service** to mark the lead as verified.

## Required environment variables (social-service)

Set these on **social-service** in Railway (production):

| Variable | Purpose |
|----------|---------|
| **`META_APP_SECRET`** | Verifies `X-Hub-Signature-256` on `POST /webhooks/whatsapp`. Without it, the handler returns **503** and no lead is ever confirmed. |
| **`WHATSAPP_WEBHOOK_VERIFY_TOKEN`** | Must match the **Verify token** you enter in Meta Developer Console when subscribing the webhook. Used by `GET /webhooks/whatsapp` for the challenge. If unset, **`META_WEBHOOK_VERIFY_TOKEN`** is used as a fallback. |
| **`CLIENTS_SERVICE_URL`** | Base URL for `POST /internal/pulse-leads/confirm` (usually already set). |
| **`INTERNAL_SERVICE_TOKEN`** | Must match clients-service (already required for internal calls). |

**BFF** should expose **`NEXT_PUBLIC_SABUJI_WHATSAPP_NUMBER`** (digits or E.164) so the chatbot `wa.me` link points at the same WhatsApp Business number that receives webhooks.

## Meta Developer Console

1. **WhatsApp** → **Configuration** → **Webhook**: Callback URL = `https://<your-social-service-host>/webhooks/whatsapp`
2. **Verify token** = same string as `WHATSAPP_WEBHOOK_VERIFY_TOKEN` (or `META_WEBHOOK_VERIFY_TOKEN`).
3. Subscribe to **`messages`** (and any fields your app needs).
4. **App settings** → copy **App secret** → `META_APP_SECRET`.

## Verify with Railway CLI

```bash
railway service link social-service
railway variables set META_APP_SECRET="your-app-secret" WHATSAPP_WEBHOOK_VERIFY_TOKEN="your-chosen-verify-token"
```

Redeploy social-service after changing variables.

## Flow summary

1. Visitor submits the form → `POST /public/pulse-leads` (clients-service) stores `confirmCode`, `sessionId`.
2. Chatbot polls `GET /public/pulse-leads/confirm-status?sessionId=…` every 3s.
3. User sends the code from WhatsApp → Meta → `POST social-service/webhooks/whatsapp` → `POST clients-service/internal/pulse-leads/confirm`.
4. Poll returns `confirmed: true` → chatbot shows the success message and enables follow-up chat.

If webhooks are misconfigured, polling never succeeds; the UI should offer **skip** and **timeout** fallbacks (see `PulseChatbot.tsx`).

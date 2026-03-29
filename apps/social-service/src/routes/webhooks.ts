import { Router, Request, Response } from "express";
import crypto from "crypto";
import { getServiceUrl } from "../lib/env";
import { internalFetch } from "../lib/internal-fetch";

const router = Router();

function verifyMetaSignature(payload: string, signature: string | undefined, secret: string): boolean {
  if (!signature || !signature.startsWith("sha256=")) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(payload).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

/** GET /webhooks/meta — Meta subscription verification */
router.get("/meta", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  const verifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN;
  if (mode === "subscribe" && verifyToken && token === verifyToken && challenge) {
    return res.status(200).send(challenge);
  }
  res.status(403).send("Forbidden");
});

/** POST /webhooks/meta — Meta webhook events (signature always verified) */
router.post("/meta", async (req: Request, res: Response) => {
  const secret = process.env.META_APP_SECRET;
  if (!secret) {
    return res.status(503).send("Webhook verification not configured");
  }
  const rawBody = typeof (req as any).rawBody === "string" ? (req as any).rawBody : (Buffer.isBuffer(req.body) ? req.body.toString("utf8") : JSON.stringify(req.body ?? {}));
  const sig = req.headers["x-hub-signature-256"] as string | undefined;
  if (!verifyMetaSignature(rawBody, sig, secret)) {
    return res.status(401).send("Invalid signature");
  }
  res.status(200).send("OK");
});

/** GET /webhooks/twitter — Twitter CRC verification */
router.get("/twitter", (req, res) => {
  const crcToken = req.query.crc_token as string | undefined;
  const consumerSecret = process.env.TWITTER_CONSUMER_SECRET;
  if (crcToken && consumerSecret) {
    const hash = crypto.createHmac("sha256", consumerSecret).update(crcToken).digest("base64");
    return res.status(200).json({ response_token: "sha256=" + hash });
  }
  res.status(403).send("Forbidden");
});

function verifyTwitterSignature(payload: string | Buffer, signature: string | undefined, secret: string): boolean {
  if (!signature || !secret) return false;
  const raw = typeof payload === "string" ? payload : payload.toString("utf8");
  const expected = crypto.createHmac("sha256", secret).update(raw).digest("base64");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "base64"), Buffer.from(signature, "base64"));
  } catch {
    return false;
  }
}

/** POST /webhooks/twitter — Twitter webhook events (signature always verified) */
router.post("/twitter", async (req: Request, res: Response) => {
  const secret = process.env.TWITTER_CONSUMER_SECRET;
  if (!secret) {
    return res.status(503).send("Webhook verification not configured");
  }
  const rawBody = typeof (req as any).rawBody === "string" ? (req as any).rawBody : (Buffer.isBuffer(req.body) ? req.body.toString("utf8") : JSON.stringify(req.body ?? {}));
  const sig = req.headers["x-twitter-webhooks-signature"] as string | undefined;
  if (!verifyTwitterSignature(rawBody, sig, secret)) {
    return res.status(401).send("Invalid signature");
  }
  res.status(200).send("OK");
});

/** GET /webhooks/whatsapp — WhatsApp webhook verification (same Meta endpoint pattern) */
router.get("/whatsapp", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  const verifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN ?? process.env.META_WEBHOOK_VERIFY_TOKEN;
  if (mode === "subscribe" && verifyToken && token === verifyToken && challenge) {
    return res.status(200).send(challenge);
  }
  res.status(403).send("Forbidden");
});

/** POST /webhooks/whatsapp — WhatsApp delivery/read status callbacks */
router.post("/whatsapp", async (req: Request, res: Response) => {
  const secret = process.env.META_APP_SECRET;
  if (!secret) {
    return res.status(503).send("Webhook verification not configured");
  }
  const rawBody = typeof (req as any).rawBody === "string" ? (req as any).rawBody : (Buffer.isBuffer(req.body) ? req.body.toString("utf8") : JSON.stringify(req.body ?? {}));
  const sig = req.headers["x-hub-signature-256"] as string | undefined;
  if (!verifyMetaSignature(rawBody, sig, secret)) {
    return res.status(401).send("Invalid signature");
  }

  try {
    const body = Buffer.isBuffer(req.body)
      ? JSON.parse(rawBody || "{}")
      : req.body as any;
    const entries = body?.entry ?? [];
    for (const entry of entries) {
      const changes = entry?.changes ?? [];
      for (const change of changes) {
        if (change.field === "messages") {
          const statuses = change.value?.statuses ?? [];
          for (const status of statuses) {
            console.log(`[whatsapp-webhook] Message ${status.id}: ${status.status} (recipient: ${status.recipient_id})`);
          }
          const messages = change.value?.messages ?? [];
          const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
          for (const msg of messages) {
            if (msg?.type !== "text" || !msg?.text?.body) continue;
            const body = String(msg.text.body);
            if (!/SABUJI/i.test(body)) continue;
            const from = typeof msg.from === "string" ? msg.from : "";
            if (!from) continue;
            try {
              const r = await internalFetch(`${clientsUrl}/internal/pulse-leads/confirm`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ phone: from, code: body }),
              });
              if (!r.ok) {
                const err = await r.text();
                console.warn("[whatsapp-webhook] pulse confirm failed:", r.status, err.slice(0, 200));
              }
            } catch (e) {
              console.warn("[whatsapp-webhook] pulse confirm error:", e);
            }
          }
        }
      }
    }
  } catch (e) {
    console.warn("[whatsapp-webhook] Error processing:", e);
  }

  res.status(200).send("OK");
});

export { router as webhooksRoutes };

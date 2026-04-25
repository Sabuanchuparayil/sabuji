import { svcLog} from "@sabuji/shared";
import { Router, Request, Response } from "express";
import crypto from "crypto";
import { getServiceUrl } from "../lib/env";
import { internalFetch } from "../lib/internal-fetch";
import { prisma } from "../lib/db";
import { appendInboxMessage, findConnectionByPageId, createMentionInboxFromWebhook } from "../lib/inbox-persist";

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

async function forwardMentionsToClients(mentions: { platform: string; text: string; author: string; externalId: string; url?: string; sentiment?: string }[]): Promise<void> {
  if (mentions.length === 0) return;
  const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
  try {
    await internalFetch(`${clientsUrl}/internal/mentions/ingest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mentions }),
    });
  } catch (e) {
    svcLog.warn("[webhooks] Failed to forward mentions to clients-service:", e);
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

/** POST /webhooks/meta — Meta webhook events: processes comments, mentions, messages */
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

  // Respond immediately to avoid Meta timeout, process in background
  res.status(200).send("OK");

  try {
    const body = Buffer.isBuffer(req.body) ? JSON.parse(rawBody || "{}") : (req.body as any);
    const entries = body?.entry ?? [];
    const mentions: { platform: string; text: string; author: string; externalId: string; url?: string }[] = [];

    for (const entry of entries) {
      const pageId = String(entry.id ?? "");
      // Messenger (Page) — each entry may include messaging[] (PSID DMs)
      const messagingEvents = (entry as { messaging?: any[] })?.messaging ?? [];
      for (const ev of messagingEvents) {
        const senderId = ev?.sender?.id;
        const text =
          typeof ev?.message?.text === "string"
            ? ev.message.text
            : typeof ev?.message?.body === "string"
              ? ev.message.body
              : "";
        if (!senderId || !pageId) continue;
        const conn = await findConnectionByPageId(pageId);
        if (!conn) continue;
        const mid = ev?.message?.mid ?? ev?.message?.message_id;
        try {
          await appendInboxMessage({
            connectionId: conn.id,
            clientId: conn.clientId,
            platform: "facebook",
            threadType: "dm",
            externalThreadId: `dm_${String(senderId)}`,
            participantId: String(senderId),
            text: text || null,
            externalMessageId: mid != null ? String(mid) : null,
            direction: "inbound",
          });
        } catch (err) {
          svcLog.warn("[meta-webhook] inbox DM persist failed:", err);
        }
      }

      const changes = entry?.changes ?? [];

      for (const change of changes) {
        const field = change.field;
        const value = change.value;

        if (field === "feed" && value) {
          // Post comments and mentions on page
          const item = value.item; // "comment" | "post" | "status"
          const verb = value.verb; // "add" | "edited" | "remove"
          if (verb === "remove") continue;

          if (item === "comment" || item === "post") {
            const platformPostId = value.post_id ?? value.comment_id;
            if (platformPostId) {
              const job = await prisma.publishJob.findFirst({
                where: { platformPostId: String(platformPostId), platform: "facebook" },
                select: { id: true, contentItemId: true, clientId: true, connectionId: true },
              });

              if (job?.clientId) {
                mentions.push({
                  platform: "facebook",
                  text: value.message ?? value.text ?? "",
                  author: value.sender_name ?? value.from?.name ?? "Unknown",
                  externalId: String(value.comment_id ?? value.post_id ?? ""),
                  url: value.link ?? undefined,
                });
                const cid = value.comment_id != null ? String(value.comment_id) : null;
                if (cid && job.connectionId) {
                  try {
                    await appendInboxMessage({
                      connectionId: job.connectionId,
                      clientId: job.clientId,
                      platform: "facebook",
                      threadType: "comment",
                      externalThreadId: `fb_comment_${cid}`,
                      publishJobId: job.id,
                      participantName: value.from?.name ?? value.sender_name ?? null,
                      participantId: value.from?.id != null ? String(value.from.id) : null,
                      text: (value.message ?? value.text ?? null) as string | null,
                      externalMessageId: cid,
                      direction: "inbound",
                    });
                  } catch (err) {
                    svcLog.warn("[meta-webhook] inbox FB comment persist failed:", err);
                  }
                }
              }
            }
          }
        }

        if (field === "mention" && value) {
          mentions.push({
            platform: "instagram",
            text: value.text ?? value.caption ?? "",
            author: value.username ?? "Unknown",
            externalId: String(value.media_id ?? value.comment_id ?? ""),
          });
          if (pageId) {
            const conn = await findConnectionByPageId(pageId);
            if (conn) {
              await createMentionInboxFromWebhook({
                connectionId: conn.id,
                clientId: conn.clientId,
                platform: "instagram",
                externalId: String(value.media_id ?? value.comment_id ?? "mention"),
                text: value.text ?? value.caption ?? "",
                author: value.username ?? "Unknown",
              });
            }
          }
        }

        if (field === "comments" && value) {
          const mediaId = value.media?.id;
          if (mediaId) {
            const job = await prisma.publishJob.findFirst({
              where: { platformPostId: String(mediaId), platform: "instagram" },
              select: { id: true, contentItemId: true, clientId: true, connectionId: true },
            });
            if (job) {
              svcLog.info(`[meta-webhook] Instagram comment on post ${mediaId}: "${(value.text ?? "").slice(0, 100)}"`);
              const commentId = value.id != null ? String(value.id) : `ig_${String(mediaId)}_${Date.now()}`;
              try {
                await appendInboxMessage({
                  connectionId: job.connectionId,
                  clientId: job.clientId,
                  platform: "instagram",
                  threadType: "comment",
                  externalThreadId: `ig_comment_${commentId}`,
                  publishJobId: job.id,
                  participantName: (value.from?.username ?? value.from?.name ?? null) as string | null,
                  participantId: value.from?.id != null ? String(value.from.id) : null,
                  text: (value.text ?? null) as string | null,
                  externalMessageId: commentId,
                  direction: "inbound",
                });
              } catch (err) {
                svcLog.warn("[meta-webhook] inbox IG comment persist failed:", err);
              }
            }
          }
        }

        if (field === "messages" && value) {
          const messages = (value as { messages?: any[] }).messages ?? [];
          const senderFromValue = (value as { sender?: { id?: string } }).sender;
          for (const msg of messages) {
            const body =
              (typeof msg.text === "string" ? msg.text : null) ??
              (typeof msg.text?.body === "string" ? msg.text.body : null) ??
              (typeof msg.message?.text === "string" ? msg.message.text : null) ??
              "";
            svcLog.info(`[meta-webhook] Message from ${msg.from ?? pageId}: ${body.slice(0, 100)}`);
            const sender = msg.from ?? senderFromValue?.id;
            if (!sender || !pageId) continue;
            const conn = await findConnectionByPageId(pageId);
            if (!conn) continue;
            const mid = msg.mid ?? msg.message?.mid ?? msg.message_id;
            try {
              await appendInboxMessage({
                connectionId: conn.id,
                clientId: conn.clientId,
                platform: "facebook",
                threadType: "dm",
                externalThreadId: `dm_${String(sender)}`,
                participantId: String(sender),
                text: body || null,
                externalMessageId: mid != null ? String(mid) : null,
                direction: "inbound",
              });
            } catch (err) {
              svcLog.warn("[meta-webhook] inbox message field persist failed:", err);
            }
          }
        }
      }
    }

    if (mentions.length > 0) {
      await forwardMentionsToClients(mentions);
    }
  } catch (e) {
    svcLog.error("[meta-webhook] Error processing event:", e);
  }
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

/** POST /webhooks/twitter — Twitter webhook events: processes tweets, mentions, DMs */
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

  // Respond immediately to avoid Twitter timeout, process in background
  res.status(200).send("OK");

  try {
    const body = Buffer.isBuffer(req.body) ? JSON.parse(rawBody || "{}") : (req.body as any);
    const mentions: { platform: string; text: string; author: string; externalId: string; url?: string }[] = [];

    // Tweet creation events (mentions / replies)
    const tweetEvents = body?.tweet_create_events ?? [];
    for (const tweet of tweetEvents) {
      const authorScreenName = tweet.user?.screen_name ?? "unknown";
      const tweetId = String(tweet.id_str ?? tweet.id ?? "");
      const text = tweet.extended_tweet?.full_text ?? tweet.text ?? "";

      // Check if this mentions any of our connected accounts
      const userMentions = tweet.entities?.user_mentions ?? [];
      if (userMentions.length > 0) {
        const mentionedScreenNames = userMentions.map((u: any) => String(u.screen_name ?? "").toLowerCase());
        const connectedAccounts = await prisma.platformConnection.findMany({
          where: { platform: "twitter", isActive: true },
          select: { accountHandle: true, clientId: true },
        });

        for (const conn of connectedAccounts) {
          const handle = conn.accountHandle.replace(/^@/, "").toLowerCase();
          if (mentionedScreenNames.includes(handle)) {
            mentions.push({
              platform: "twitter",
              text,
              author: `@${authorScreenName}`,
              externalId: tweetId,
              url: `https://twitter.com/${authorScreenName}/status/${tweetId}`,
            });
            break;
          }
        }
      }
    }

    // Direct message events
    const dmEvents = body?.direct_message_events ?? [];
    for (const dm of dmEvents) {
      if (dm.type === "message_create") {
        const senderId = dm.message_create?.sender_id;
        const text = dm.message_create?.message_data?.text ?? "";
        svcLog.info(`[twitter-webhook] DM from ${senderId}: "${text.slice(0, 100)}"`);
      }
    }

    // Follow events
    const followEvents = body?.follow_events ?? [];
    for (const follow of followEvents) {
      if (follow.type === "follow") {
        svcLog.info(`[twitter-webhook] New follower: @${follow.source?.screen_name}`);
      }
    }

    if (mentions.length > 0) {
      await forwardMentionsToClients(mentions);
    }
  } catch (e) {
    svcLog.error("[twitter-webhook] Error processing event:", e);
  }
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
            svcLog.info(`[whatsapp-webhook] Message ${status.id}: ${status.status} (recipient: ${status.recipient_id})`);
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
                svcLog.warn("[whatsapp-webhook] pulse confirm failed", { status: r.status, err: err.slice(0, 200) });
              }
            } catch (e) {
              svcLog.warn("[whatsapp-webhook] pulse confirm error:", e);
            }
          }
        }
      }
    }
  } catch (e) {
    svcLog.warn("[whatsapp-webhook] Error processing:", e);
  }

  res.status(200).send("OK");
});

export { router as webhooksRoutes };

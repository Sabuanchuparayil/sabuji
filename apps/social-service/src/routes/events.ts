import { Router } from "express";
import type { Response } from "express";
import { requireAuth, requireAgencyOrPortal } from "../middleware/tenant";
import { inboxUnreadCountForUser } from "../lib/inbox-unread-query";

const router = Router();
router.use(requireAuth);
router.use(requireAgencyOrPortal);

/** GET /events/stream — SSE heartbeat + inbox unread updates (scoped like /inbox/unread-count). */
router.get("/stream", async (req: any, res: Response) => {
  const clientId = typeof req.query.clientId === "string" ? req.query.clientId : undefined;

  req.socket.setKeepAlive?.(true);
  req.socket.setTimeout?.(0);

  res.status(200);
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  let lastSent = -1;
  let interval: ReturnType<typeof setInterval> | undefined;
  let closed = false;

  const cleanup = () => {
    closed = true;
    if (interval) {
      clearInterval(interval);
      interval = undefined;
    }
  };

  const writeEvent = (payload: Record<string, unknown>) => {
    if (closed) return;
    try {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    } catch {
      cleanup();
    }
  };

  const pulse = async (): Promise<boolean> => {
    if (closed) return false;
    const r = await inboxUnreadCountForUser(req.user, clientId);
    if (!r.ok) {
      writeEvent({ type: "error", code: String(r.status), message: r.error });
      cleanup();
      try {
        res.end();
      } catch {
        /* ignore */
      }
      return false;
    }
    if (r.count !== lastSent) {
      lastSent = r.count;
      writeEvent({ type: "inbox_update", count: r.count });
    }
    writeEvent({ type: "heartbeat", ts: Date.now(), count: r.count });
    return true;
  };

  req.on("close", cleanup);

  const ok = await pulse();
  if (ok && !closed) {
    interval = setInterval(() => {
      pulse().catch(() => cleanup());
    }, 12_000);
  }
});

export { router as eventsRoutes };

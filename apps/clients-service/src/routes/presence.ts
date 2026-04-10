import { Router } from "express";
import { canAccessClient } from "../lib/access";

const router = Router({ mergeParams: true });

interface PresenceEntry {
  userId: string;
  name: string;
  lastSeen: number;
}

const store = new Map<string, Map<string, PresenceEntry>>();
const TTL_MS = 60_000;

function cleanup(clientId: string) {
  const map = store.get(clientId);
  if (!map) return;
  const now = Date.now();
  for (const [uid, entry] of map) {
    if (now - entry.lastSeen > TTL_MS) map.delete(uid);
  }
  if (map.size === 0) store.delete(clientId);
}

/** POST /clients/:clientId/presence/heartbeat */
router.post("/heartbeat", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const userId = req.user?.sub ?? req.user?.user?.id ?? "";
  const name = req.user?.name ?? req.user?.user?.name ?? "Unknown";

  if (!store.has(clientId)) store.set(clientId, new Map());
  store.get(clientId)!.set(userId, { userId, name, lastSeen: Date.now() });
  cleanup(clientId);

  const viewers = Array.from(store.get(clientId)?.values() ?? []).filter(
    (v) => v.userId !== userId,
  );

  return res.json({ viewers });
});

/** GET /clients/:clientId/presence */
router.get("/", async (req: any, res) => {
  const { clientId } = req.params;
  const allowed = await canAccessClient(req.user, clientId);
  if (!allowed) return res.status(404).json({ error: "Client not found" });

  const userId = req.user?.sub ?? req.user?.user?.id ?? "";
  cleanup(clientId);

  const viewers = Array.from(store.get(clientId)?.values() ?? []).filter(
    (v) => v.userId !== userId,
  );

  return res.json({ viewers });
});

export { router as presenceRoutes };

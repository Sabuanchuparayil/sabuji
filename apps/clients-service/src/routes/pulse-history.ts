import { svcLog} from "@sabuji/shared";
import { Router } from "express";
import { prisma } from "../lib/db";
import { canAccessClient } from "../lib/access";

const router = Router({ mergeParams: true });

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** GET / */
router.get("/", async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const allowed = await canAccessClient(req.user, clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });
    const rows = await prisma.pulseSnapshot.findMany({
      where: { clientId },
      orderBy: { snapshotMonth: "asc" },
    });
    return res.json(rows);
  } catch (e: unknown) {
    svcLog.error("[pulse-history]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to load pulse history" });
  }
});

/** GET /delta */
router.get("/delta", async (req: any, res) => {
  try {
    const { clientId } = req.params;
    const allowed = await canAccessClient(req.user, clientId);
    if (!allowed) return res.status(404).json({ error: "Client not found" });

    const recent = await prisma.pulseSnapshot.findMany({
      where: { clientId },
      orderBy: { snapshotMonth: "desc" },
      take: 2,
    });

    const current = recent[0];
    const previous = recent[1];
    const currentScore = current?.score ?? null;
    const previousScore = previous?.score ?? null;
    const currentMonth = current?.snapshotMonth ?? null;

    let deltaVsPrevious: number | null = null;
    if (currentScore != null && previousScore != null) {
      deltaVsPrevious = currentScore - previousScore;
    }

    const threeMo = new Date();
    threeMo.setMonth(threeMo.getMonth() - 3);
    const targetMonth = monthKey(threeMo);
    const snap3 = await prisma.pulseSnapshot.findUnique({
      where: {
        clientId_snapshotMonth: { clientId, snapshotMonth: targetMonth },
      },
    });
    const score3MonthsAgo = snap3?.score ?? null;
    let deltaVs3MonthsAgo: number | null = null;
    if (currentScore != null && score3MonthsAgo != null) {
      deltaVs3MonthsAgo = currentScore - score3MonthsAgo;
    }

    return res.json({
      currentScore,
      previousScore,
      deltaVsPrevious,
      score3MonthsAgo,
      deltaVs3MonthsAgo,
      currentMonth,
    });
  } catch (e: unknown) {
    svcLog.error("[pulse-history/delta]", e instanceof Error ? e.message : e);
    return res.status(500).json({ error: "Failed to load pulse delta" });
  }
});

export { router as pulseHistoryRoutes };

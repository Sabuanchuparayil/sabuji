import { Router } from "express";
import { prisma } from "../lib/db";
import { requireAuth } from "../middleware/tenant";
import { canEditAsAgency } from "../lib/access";
import { getCalendarEntries } from "@sabuji/regional-data";

const router = Router();
router.use(requireAuth);

/** GET /cultural-events — list events for agency, merged with seed data from regional-data */
router.get("/", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency membership required" });

  const year = req.query.year ? Number(req.query.year) : undefined;
  const month = req.query.month ? Number(req.query.month) : undefined;
  const market = req.query.market ? String(req.query.market) : undefined;

  const where: Record<string, unknown> = { agencyId };
  if (year) {
    const start = new Date(Date.UTC(year, month ? month - 1 : 0, 1));
    const end = month
      ? new Date(Date.UTC(year, month, 0, 23, 59, 59))
      : new Date(Date.UTC(year, 11, 31, 23, 59, 59));
    where.date = { gte: start, lte: end };
  }
  if (market) where.markets = { has: market.toUpperCase() };

  const [customEvents, seedEntries] = await Promise.all([
    prisma.culturalEvent.findMany({ where, orderBy: { date: "asc" }, take: 500 }),
    Promise.resolve(getCalendarEntries({ market, year, month })),
  ]);

  const seedAsMerged = seedEntries.map((s) => ({
    ...s,
    source: "seed" as const,
    isActive: true,
  }));
  const customAsMerged = customEvents.map((c) => ({
    ...c,
    source: "custom" as const,
  }));

  const merged = [...seedAsMerged, ...customAsMerged].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

  return res.json(merged);
});

/** GET /cultural-events/upcoming — events in next 30 days */
router.get("/upcoming", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency membership required" });

  const now = new Date();
  const thirtyDaysLater = new Date(now);
  thirtyDaysLater.setDate(now.getDate() + 30);

  const customEvents = await prisma.culturalEvent.findMany({
    where: {
      agencyId,
      isActive: true,
      date: { gte: now, lte: thirtyDaysLater },
    },
    orderBy: { date: "asc" },
    take: 200,
  });

  const seedEntries = getCalendarEntries();
  const upcomingSeed = seedEntries.filter((s) => {
    const d = new Date(s.date);
    return d >= now && d <= thirtyDaysLater;
  });

  const merged = [
    ...upcomingSeed.map((s) => ({ ...s, source: "seed" as const, isActive: true })),
    ...customEvents.map((c) => ({ ...c, source: "custom" as const })),
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  return res.json(merged);
});

/** POST /cultural-events — create custom event */
router.post("/", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency membership required" });
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can create events" });

  const { name, date, endDate, type, markets, commercialOpportunity, leadTimeDays, hashtags } = req.body ?? {};
  if (!name || !date) return res.status(400).json({ error: "Name and date are required" });
  const parsedDate = new Date(date);
  if (isNaN(parsedDate.getTime())) return res.status(400).json({ error: "Invalid date" });
  if (endDate && isNaN(new Date(endDate).getTime())) return res.status(400).json({ error: "Invalid endDate" });

  const VALID_TYPES = ["religious", "national", "shopping", "global", "custom", "cultural", "commercial"];
  const validatedType = VALID_TYPES.includes(type) ? type : "global";
  const validatedLeadTime = typeof leadTimeDays === "number" ? Math.max(0, Math.min(365, leadTimeDays)) : 7;

  const event = await prisma.culturalEvent.create({
    data: {
      agencyId,
      name: String(name).slice(0, 255),
      date: parsedDate,
      endDate: endDate ? new Date(endDate) : null,
      type: validatedType,
      markets: Array.isArray(markets) ? markets.slice(0, 20).map((m: unknown) => String(m).toUpperCase().slice(0, 10)) : [],
      commercialOpportunity: commercialOpportunity || "medium",
      leadTimeDays: validatedLeadTime,
      hashtags: Array.isArray(hashtags) ? hashtags.slice(0, 30).map((h: unknown) => String(h).slice(0, 100)) : [],
      isActive: true,
    },
  });
  return res.status(201).json(event);
});

/** PATCH /cultural-events/:eventId — update event */
router.patch("/:eventId", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency membership required" });
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can update events" });

  const { eventId } = req.params;
  const body = req.body ?? {};
  const data: Record<string, unknown> = {};

  if (body.name !== undefined) data.name = String(body.name).slice(0, 255);
  if (body.date !== undefined) data.date = new Date(body.date);
  if (body.endDate !== undefined) data.endDate = body.endDate ? new Date(body.endDate) : null;
  if (body.type !== undefined) data.type = body.type;
  if (Array.isArray(body.markets)) data.markets = body.markets.slice(0, 20).map((m: unknown) => String(m).toUpperCase().slice(0, 10));
  if (body.commercialOpportunity !== undefined) data.commercialOpportunity = body.commercialOpportunity;
  if (body.leadTimeDays !== undefined) data.leadTimeDays = Number(body.leadTimeDays);
  if (Array.isArray(body.hashtags)) data.hashtags = body.hashtags.slice(0, 30).map((h: unknown) => String(h).slice(0, 100));
  if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);

  const updated = await prisma.culturalEvent.updateMany({
    where: { id: eventId, agencyId },
    data: data as any,
  });
  if (updated.count === 0) return res.status(404).json({ error: "Cultural event not found" });

  const event = await prisma.culturalEvent.findUnique({ where: { id: eventId } });
  return res.json(event);
});

/** DELETE /cultural-events/:eventId — delete custom event */
router.delete("/:eventId", async (req: any, res) => {
  const { agencyId } = req.user;
  if (!agencyId) return res.status(403).json({ error: "Agency membership required" });
  if (!canEditAsAgency(req.user)) return res.status(403).json({ error: "Only agency editors can delete events" });

  const deleted = await prisma.culturalEvent.deleteMany({
    where: { id: req.params.eventId, agencyId },
  });
  if (deleted.count === 0) return res.status(404).json({ error: "Cultural event not found" });
  return res.json({ success: true });
});

export { router as culturalEventRoutes };

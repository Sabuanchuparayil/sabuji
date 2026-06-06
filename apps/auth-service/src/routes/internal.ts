import { Router } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/db";
import { validatePassword } from "../lib/password-policy";
import { isTokenDenied } from "../lib/token-denylist";

const router = Router();

/** POST /internal/create-user - called by Platform when accepting agency invite or signup */
router.post("/create-user", async (req, res) => {
  const body = req.body ?? {};
  const { email, name, password, agencyId, agencyRole } = body;
  if (!email || !name || !agencyId || !agencyRole) {
    return res.status(400).json({ error: "email, name, agencyId, agencyRole required" });
  }
  const hasPassword = typeof password === "string" && password.length > 0;
  if (hasPassword) {
    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      return res.status(400).json({ error: pwCheck.message ?? "Invalid password" });
    }
  }
  const existing = await prisma.user.findUnique({ where: { email: String(email).trim().toLowerCase() } });
  if (existing) {
    return res.status(400).json({
      error: "Email already registered",
      code: "USER_EXISTS",
      hint: "Use link-user-to-agency to add existing user to agency",
    });
  }
  const hashed = hasPassword
    ? await bcrypt.hash(String(password), 12)
    : "";
  const user = await prisma.user.create({
    data: {
      email: String(email).trim().toLowerCase(),
      name: String(name).trim(),
      password: hashed,
      agencyId: String(agencyId),
      agencyRole: String(agencyRole) as any,
      customRoleId: body.customRoleId ?? null,
    },
  });
  return res.status(201).json({ user: { id: user.id, email: user.email, name: user.name } });
});

/** POST /internal/link-user-to-agency - add existing user to agency (verify password). For agency invite when user exists. */
router.post("/link-user-to-agency", async (req, res) => {
  const body = req.body ?? {};
  const { email, password, agencyId, agencyRole } = body;
  if (!email || !password || !agencyId || !agencyRole) {
    return res.status(400).json({ error: "email, password, agencyId, agencyRole required" });
  }
  const normalized = String(email).trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalized }, select: { id: true, password: true } });
  if (!user) return res.status(404).json({ error: "User not found" });
  const match = await bcrypt.compare(String(password), user.password);
  if (!match) return res.status(400).json({ error: "Invalid password" });
  await prisma.user.update({
    where: { id: user.id },
    data: { agencyId: String(agencyId), agencyRole: String(agencyRole) as any, customRoleId: body.customRoleId ?? undefined },
  });
  return res.json({ user: { id: user.id, email: normalized } });
});

/** POST /internal/ensure-user - create user if not exists, else verify password. For client invite accept. */
router.post("/ensure-user", async (req, res) => {
  const { email, name, password } = req.body ?? {};
  if (!email || !password) return res.status(400).json({ error: "email and password required" });
  const pwCheck = validatePassword(password);
  if (!pwCheck.valid) {
    return res.status(400).json({ error: pwCheck.message ?? "Invalid password" });
  }
  const normalized = String(email).trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: normalized }, select: { id: true, password: true } });
  if (user) {
    const match = await bcrypt.compare(String(password), user.password);
    if (!match) return res.status(400).json({ error: "Existing user: wrong password" });
    return res.json({ userId: user.id });
  }
  const hashed = await bcrypt.hash(String(password), 12);
  const created = await prisma.user.create({
    data: {
      email: normalized,
      name: typeof name === "string" && name.trim() ? name.trim() : normalized.split("@")[0],
      password: hashed,
    },
  });
  return res.status(201).json({ userId: created.id });
});

/** GET /internal/agency/:agencyId/user-count — active team members for plan limits */
router.get("/agency/:agencyId/user-count", async (req, res) => {
  const { agencyId } = req.params;
  const count = await prisma.user.count({ where: { agencyId } });
  return res.json({ count });
});

/** GET /internal/agency/:agencyId/users - list users for agency (Platform admin) */
router.get("/agency/:agencyId/users", async (req, res) => {
  const { agencyId } = req.params;
  const users = await prisma.user.findMany({
    where: { agencyId },
    select: { id: true, email: true, name: true, agencyRole: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  return res.json(users);
});

/** POST /internal/set-password - set password for user (Platform admin reset) */
router.post("/set-password", async (req, res) => {
  const { userId, newPassword } = req.body ?? {};
  if (!userId || !newPassword) return res.status(400).json({ error: "userId and newPassword required" });
  const pwCheck = validatePassword(newPassword);
  if (!pwCheck.valid) return res.status(400).json({ error: pwCheck.message ?? "Invalid password" });
  const user = await prisma.user.findUnique({ where: { id: String(userId) }, select: { id: true } });
  if (!user) return res.status(404).json({ error: "User not found" });
  const hashed = await bcrypt.hash(String(newPassword), 12);
  await prisma.user.update({ where: { id: String(userId) }, data: { password: hashed } });
  return res.json({ ok: true });
});

/** GET /internal/users/search-ids?q= — resolve users by email/name substring (platform audit log filters) */
router.get("/users/search-ids", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (q.length < 2) return res.json({ ids: [] as string[] });
  const users = await prisma.user.findMany({
    where: {
      OR: [
        { email: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
      ],
    },
    select: { id: true },
    take: 80,
  });
  return res.json({ ids: users.map((u) => u.id) });
});

/** GET /internal/users?ids=id1,id2 - batch resolve user id -> { id, email, name } for stakeholder lists */
router.get("/users", async (req, res) => {
  const ids = req.query.ids;
  if (!ids || typeof ids !== "string") return res.status(400).json({ error: "ids query required" });
  const idList = ids.split(",").map((s) => s.trim()).filter(Boolean);
  if (idList.length === 0) return res.json([]);
  const users = await prisma.user.findMany({
    where: { id: { in: idList } },
    select: { id: true, email: true, name: true },
  });
  return res.json(users);
});

/** GET /internal/platform-admin-ids — for in-app alerts when integrations fail */
router.get("/platform-admin-ids", async (_req, res) => {
  const users = await prisma.user.findMany({
    where: { agencyId: null, agencyRole: "PLATFORM_ADMIN" },
    select: { id: true },
  });
  return res.json({ userIds: users.map((u) => u.id) });
});

/** GET /internal/tokens/:jti/denied — check whether an access token jti is revoked */
router.get("/tokens/:jti/denied", async (req, res) => {
  const { jti } = req.params;
  if (!jti) return res.status(400).json({ error: "jti required" });
  try {
    const denied = await isTokenDenied(jti);
    return res.json({ denied });
  } catch {
    return res.json({ denied: false });
  }
});

/** GET /internal/stats/user-counts-by-agency — { [agencyId]: count } for admin dashboard */
router.get("/stats/user-counts-by-agency", async (_req, res) => {
  const rows = await prisma.user.groupBy({
    by: ["agencyId"],
    where: { agencyId: { not: null } },
    _count: { id: true },
  });
  const map: Record<string, number> = {};
  for (const r of rows) {
    if (r.agencyId) map[r.agencyId] = r._count.id;
  }
  return res.json(map);
});

export { router as internalRoutes };

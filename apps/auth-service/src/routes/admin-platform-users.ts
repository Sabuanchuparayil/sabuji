import { Router } from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/db";
import { requireAuth, requireJwtPlatformAdmin } from "../middleware/jwt-auth";
import { validatePassword } from "../lib/password-policy";

const router = Router();
router.use(requireAuth);
router.use(requireJwtPlatformAdmin);

const PLATFORM_ROLES = new Set(["PLATFORM_ADMIN", "PLATFORM_SUPPORT", "PLATFORM_OPERATIONS"]);

/** GET /admin/users — list platform staff (agencyId null) */
router.get("/users", async (_req, res) => {
  const users = await prisma.user.findMany({
    where: { agencyId: null },
    select: {
      id: true,
      email: true,
      name: true,
      agencyRole: true,
      emailVerified: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
  return res.json({ items: users });
});

/** POST /admin/users — create platform user */
router.post("/users", async (req, res) => {
  const body = req.body ?? {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const agencyRole = typeof body.agencyRole === "string" ? body.agencyRole.trim() : "";
  if (!name || !email || !password) {
    return res.status(400).json({ error: "name, email, and password required" });
  }
  const pwCheck = validatePassword(password);
  if (!pwCheck.valid) {
    return res.status(400).json({ error: pwCheck.message });
  }
  if (!PLATFORM_ROLES.has(agencyRole)) {
    return res.status(400).json({ error: "Invalid agencyRole" });
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return res.status(409).json({ error: "Email already registered" });
  const hashed = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashed,
      agencyId: null,
      agencyRole: agencyRole as "PLATFORM_ADMIN" | "PLATFORM_SUPPORT" | "PLATFORM_OPERATIONS",
    },
    select: { id: true, email: true, name: true, agencyRole: true, createdAt: true },
  });
  return res.status(201).json(user);
});

/** PATCH /admin/users/:id */
router.patch("/users/:id", async (req, res) => {
  const { id } = req.params;
  const body = req.body ?? {};
  const agencyRole = typeof body.agencyRole === "string" ? body.agencyRole.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : undefined;

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target || target.agencyId != null) return res.status(404).json({ error: "User not found" });

  const data: { agencyRole?: "PLATFORM_ADMIN" | "PLATFORM_SUPPORT" | "PLATFORM_OPERATIONS"; name?: string } = {};
  if (agencyRole && PLATFORM_ROLES.has(agencyRole)) {
    data.agencyRole = agencyRole as "PLATFORM_ADMIN" | "PLATFORM_SUPPORT" | "PLATFORM_OPERATIONS";
  }
  if (name) data.name = name;
  if (Object.keys(data).length === 0) return res.status(400).json({ error: "Nothing to update" });

  const updated = await prisma.user.update({
    where: { id },
    data,
    select: { id: true, email: true, name: true, agencyRole: true, updatedAt: true },
  });
  return res.json(updated);
});

export { router as adminPlatformUsersRoutes };

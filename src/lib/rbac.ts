import { prisma } from "./db";

export type StakeholderRole = "CLIENT_ADMIN" | "CLIENT_EDITOR" | "CLIENT_VIEWER";

export interface StakeholderMembership {
  clientId: string;
  role: StakeholderRole;
}

export async function getStakeholderMemberships(userId: string): Promise<StakeholderMembership[]> {
  const list = await prisma.clientStakeholder.findMany({
    where: { userId },
    select: { clientId: true, role: true },
  });
  return list.map((s: { clientId: string; role: string }) => ({ clientId: s.clientId, role: s.role as StakeholderRole }));
}

export async function getStakeholderRole(userId: string, clientId: string): Promise<StakeholderRole | null> {
  const s = await prisma.clientStakeholder.findUnique({
    where: { clientId_userId: { clientId, userId } },
    select: { role: true },
  });
  return s ? (s.role as StakeholderRole) : null;
}

export function canManageStakeholders(role: StakeholderRole | null): boolean {
  return role === "CLIENT_ADMIN";
}

export function canEditRequirements(role: StakeholderRole | null): boolean {
  return role === "CLIENT_ADMIN" || role === "CLIENT_EDITOR";
}

export function canViewRequirements(role: StakeholderRole | null): boolean {
  return !!role;
}

export function canEditSocialHandles(role: StakeholderRole | null): boolean {
  return role === "CLIENT_ADMIN" || role === "CLIENT_EDITOR";
}

export function canEditBrandAssets(role: StakeholderRole | null): boolean {
  return role === "CLIENT_ADMIN" || role === "CLIENT_EDITOR";
}

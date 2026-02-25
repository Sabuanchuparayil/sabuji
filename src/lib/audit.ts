import type { Prisma } from "../../generated/prisma/client";
import { prisma } from "@/lib/db";

export type AdminAuditAction =
  | "agency.create"
  | "agency.update"
  | "agency.suspend"
  | "agency.unsuspend"
  | "invite.create";

export async function logAdminAction(
  userId: string,
  action: AdminAuditAction,
  resourceType: string,
  resourceId: string | null,
  details?: Record<string, unknown>
): Promise<void> {
  await prisma.adminAuditLog.create({
    data: {
      userId,
      action,
      resourceType,
      resourceId,
      details: details == null ? undefined : (details as Prisma.InputJsonValue),
    },
  });
}

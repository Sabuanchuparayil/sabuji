import { prisma } from "./db";

const DEFAULT_AUDIT_LOG_RETENTION_DAYS = 90;
const DEFAULT_WEBHOOK_EVENT_RETENTION_DAYS = 30;
const DEFAULT_NOTIFICATION_RETENTION_DAYS = 60;

function retentionDays(envKey: string, fallback: number): number {
  const raw = process.env[envKey]?.trim();
  if (!raw) return fallback;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export async function pruneAuditLogs(): Promise<number> {
  const days = retentionDays("AUDIT_LOG_RETENTION_DAYS", DEFAULT_AUDIT_LOG_RETENTION_DAYS);
  const cutoff = new Date(Date.now() - days * 86_400_000);
  const result = await prisma.adminAuditLog.deleteMany({
    where: { createdAt: { lt: cutoff } },
  });
  return result.count;
}

export async function pruneProcessedWebhookEvents(): Promise<number> {
  const days = retentionDays("WEBHOOK_EVENT_RETENTION_DAYS", DEFAULT_WEBHOOK_EVENT_RETENTION_DAYS);
  const cutoff = new Date(Date.now() - days * 86_400_000);
  const result = await prisma.processedWebhookEvent.deleteMany({
    where: { processedAt: { lt: cutoff } },
  });
  return result.count;
}

export async function pruneReadNotifications(): Promise<number> {
  const days = retentionDays("NOTIFICATION_RETENTION_DAYS", DEFAULT_NOTIFICATION_RETENTION_DAYS);
  const cutoff = new Date(Date.now() - days * 86_400_000);
  const result = await prisma.notification.deleteMany({
    where: {
      readAt: { not: null },
      createdAt: { lt: cutoff },
    },
  });
  return result.count;
}

export async function runAllRetentionJobs(): Promise<{
  auditLogs: number;
  webhookEvents: number;
  notifications: number;
}> {
  const [auditLogs, webhookEvents, notifications] = await Promise.all([
    pruneAuditLogs(),
    pruneProcessedWebhookEvents(),
    pruneReadNotifications(),
  ]);
  console.log(
    `[data-retention] Pruned: ${auditLogs} audit logs, ${webhookEvents} webhook events, ${notifications} notifications`,
  );
  return { auditLogs, webhookEvents, notifications };
}

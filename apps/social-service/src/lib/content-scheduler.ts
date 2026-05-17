/**
 * Content auto-scheduler: scans for ContentItems with scheduledFor in the past
 * that haven't been published yet, and auto-queues PublishJobs for them.
 * Runs every 60 seconds (publish jobs use Redis when configured, else in-process).
 */
import { prisma } from "./db";
import { addPublishJob } from "./queue";
import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

const INTERVAL_MS = 60_000; // check every minute

function getClientsServiceUrl(): string {
  return getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003");
}

export function startContentScheduler() {
  const run = async () => {
    try {
      const now = new Date();

      const dueContent = await fetchDueContent(now);
      if (dueContent.length === 0) return;

      let queued = 0;
      for (const item of dueContent) {
        try {
          const baseWhere = {
            clientId: item.clientId,
            platform: item.platform,
            isActive: true,
            platformUserId: { not: "pending" },
          };

          let connection =
            typeof item.preferredSocialConnectionId === "string" && item.preferredSocialConnectionId.trim()
              ? await prisma.platformConnection.findFirst({
                  where: { id: item.preferredSocialConnectionId.trim(), ...baseWhere },
                  select: { id: true },
                })
              : null;

          if (!connection) {
            connection = await prisma.platformConnection.findFirst({
              where: baseWhere,
              orderBy: { updatedAt: "desc" },
              select: { id: true },
            });
          }

          if (!connection) {
            await updateContentStatus(item.id, "failed", "No active connection for platform");
            continue;
          }

          const existing = await prisma.publishJob.findFirst({
            where: {
              contentItemId: item.id,
              status: { in: ["queued", "publishing", "published", "awaiting_approval"] },
            },
          });
          if (existing) continue;

          const job = await prisma.publishJob.create({
            data: {
              clientId: item.clientId,
              connectionId: connection.id,
              contentItemId: item.id,
              platform: item.platform,
              status: "queued",
              scheduledFor: item.scheduledFor,
            },
          });

          await addPublishJob(job.id);
          await updateContentStatus(item.id, "publishing", null);
          queued++;
        } catch (e) {
          console.error(`[content-scheduler] Failed to queue content ${item.id}:`, (e as Error)?.message);
        }
      }

      if (queued > 0) {
        console.log(`[content-scheduler] Auto-queued ${queued} content items for publishing`);
      }
    } catch (e) {
      console.error("[content-scheduler] Error:", (e as Error)?.message);
    }
  };

  const scheduleNext = () => {
    setTimeout(async () => {
      await run();
      scheduleNext();
    }, INTERVAL_MS);
  };
  setTimeout(async () => {
    await run();
    scheduleNext();
  }, 5000);
}

async function fetchDueContent(
  now: Date
): Promise<
  Array<{ id: string; clientId: string; platform: string; scheduledFor: Date; preferredSocialConnectionId: string | null }>
> {
  try {
    const clientsUrl = getClientsServiceUrl();
    const res = await internalFetch(
      `${clientsUrl}/internal/content/due?before=${now.toISOString()}`
    );
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<{
      id: string;
      clientId: string;
      platform: string;
      scheduledFor: Date;
      preferredSocialConnectionId?: string | null;
    }>;
    return rows.map((r) => ({
      ...r,
      preferredSocialConnectionId: r.preferredSocialConnectionId ?? null,
    }));
  } catch (e) {
    console.error("[content-scheduler] Failed to fetch due content from clients-service:", (e as Error)?.message);
    return [];
  }
}

async function updateContentStatus(
  contentId: string,
  status: string,
  error: string | null
): Promise<void> {
  try {
    const clientsUrl = getClientsServiceUrl();
    await internalFetch(`${clientsUrl}/internal/content/${contentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, publishError: error }),
    });
  } catch (e) {
    console.error(`[content-scheduler] Failed to update content ${contentId} status to "${status}":`, e instanceof Error ? e.message : e);
  }
}

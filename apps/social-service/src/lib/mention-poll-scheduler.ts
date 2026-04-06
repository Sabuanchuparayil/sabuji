import { getServiceUrl } from "./env";
import { internalFetch } from "./internal-fetch";
import { runMentionPoll } from "./mention-poller";

const FIFTEEN_MIN_MS = 15 * 60 * 1000;

/**
 * Every 15 minutes: load active keywords from clients-service and run the mention poll pipeline.
 * Set MENTION_POLL_SCHEDULER=0 to disable (use external cron POST /internal/cron/mention-poll on clients instead).
 */
export function startMentionPollScheduler(): void {
  if (process.env.MENTION_POLL_SCHEDULER === "0") {
    console.log("[mention-poll-scheduler] disabled (MENTION_POLL_SCHEDULER=0)");
    return;
  }

  let runInProgress = false;

  const run = async () => {
    if (runInProgress) {
      console.warn("[mention-poll-scheduler] skipping overlapping run");
      return;
    }
    runInProgress = true;
    try {
      const clientsUrl = getServiceUrl("CLIENTS_SERVICE_URL", "http://localhost:4003").replace(/\/$/, "");
      const res = await internalFetch(`${clientsUrl}/internal/listening/active-keywords`);
      if (!res.ok) {
        console.warn("[mention-poll-scheduler] keywords fetch failed", res.status);
        return;
      }
      const keywords = (await res.json()) as Array<{
        clientId: string;
        agencyId: string;
        keyword: string;
        type: string;
      }>;
      if (!Array.isArray(keywords) || keywords.length === 0) return;
      const result = await runMentionPoll(keywords);
      if (result.processed > 0 || result.errors.length > 0) {
        console.log(
          `[mention-poll-scheduler] processed=${result.processed} errors=${result.errors.length}`
        );
      }
    } catch (e) {
      console.error("[mention-poll-scheduler]", e);
    } finally {
      runInProgress = false;
    }
  };

  void (async () => {
    await run();
    const interval = setInterval(run, FIFTEEN_MIN_MS);
    interval.unref?.();
  })();
}

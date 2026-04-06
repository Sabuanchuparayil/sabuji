import { prisma } from "./db";
import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

export type ActiveKeywordRow = {
  clientId: string;
  agencyId: string;
  keyword: string;
  type: string;
};

/**
 * All active listening keywords for agencies with social_listening enabled (plan or override).
 */
export async function getActiveListeningKeywords(): Promise<ActiveKeywordRow[]> {
  const rows = await prisma.listeningKeyword.findMany({
    where: { isActive: true },
    include: { client: { select: { agencyId: true } } },
  });

  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002").replace(/\/$/, "");
  const agencyIds = [...new Set(rows.map((r) => r.client.agencyId))];
  const enabled = new Set<string>();

  await Promise.all(
    agencyIds.map(async (agencyId) => {
      try {
        const res = await internalFetch(`${platformUrl}/internal/agency/${agencyId}/feature/social_listening`);
        if (!res.ok) return;
        const data = (await res.json()) as { enabled?: boolean };
        if (data.enabled) enabled.add(agencyId);
      } catch {
        /* skip */
      }
    })
  );

  return rows
    .filter((r) => enabled.has(r.client.agencyId))
    .map((r) => ({
      clientId: r.clientId,
      agencyId: r.client.agencyId,
      keyword: r.keyword,
      type: r.type,
    }));
}

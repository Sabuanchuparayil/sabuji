import { prisma } from "../lib/db";
import { internalFetch } from "../lib/internal-fetch";
import { getServiceUrl } from "../lib/env";

const PLATFORM_GRAPH_URLS: Record<string, (token: string, userId: string) => { url: string; parse: (data: any) => { followers: number; following?: number; posts?: number } }> = {
  instagram: (token, userId) => ({
    url: `https://graph.facebook.com/v19.0/${userId}?fields=followers_count,follows_count,media_count&access_token=${token}`,
    parse: (d: any) => ({ followers: d.followers_count ?? 0, following: d.follows_count, posts: d.media_count }),
  }),
  facebook: (token, userId) => ({
    url: `https://graph.facebook.com/v19.0/${userId}?fields=fan_count,followers_count&access_token=${token}`,
    parse: (d: any) => ({ followers: d.followers_count ?? d.fan_count ?? 0 }),
  }),
};

export async function runFollowerSnapshotJob(connectionId: string, clientId: string): Promise<void> {
  const conn = await prisma.platformConnection.findUnique({
    where: { id: connectionId },
    select: { platform: true, platformUserId: true, accountHandle: true, accessToken: true, agencyId: true, isActive: true },
  });
  if (!conn || !conn.isActive) return;

  const graphFn = PLATFORM_GRAPH_URLS[conn.platform.toLowerCase()];
  if (!graphFn) {
    await prisma.followerSnapshot.create({
      data: { clientId, agencyId: conn.agencyId, platform: conn.platform, handle: conn.accountHandle, followers: 0, metadata: { source: "unsupported_platform" } },
    });
    return;
  }

  try {
    const { url, parse } = graphFn(conn.accessToken, conn.platformUserId);
    const apiRes = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!apiRes.ok) {
      console.warn(`[follower-snapshot] API ${apiRes.status} for ${conn.platform}:${conn.accountHandle}`);
      return;
    }
    const data = await apiRes.json();
    const parsed = parse(data);

    await prisma.followerSnapshot.create({
      data: {
        clientId,
        agencyId: conn.agencyId,
        platform: conn.platform,
        handle: conn.accountHandle,
        followers: parsed.followers,
        following: parsed.following ?? null,
        posts: parsed.posts ?? null,
      },
    });
  } catch (e) {
    console.error(`[follower-snapshot] error for ${conn.platform}:${conn.accountHandle}:`, e instanceof Error ? e.message : e);
  }
}

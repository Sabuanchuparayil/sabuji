import {
  defaultTransactionalFromHeader,
  publicAppOrigin,
  renderActionEmail,
  sendPlunkTransactional,
  type ActionEmailSlug,
} from "@sabuji/shared";
import { resolveSetting } from "./platform-settings";
import { internalFetch } from "./internal-fetch";
import { getServiceUrl } from "./env";

const NEUTRAL_DEFAULT_FROM = defaultTransactionalFromHeader();
const NEUTRAL_DEFAULT_BRAND =
  process.env.NEUTRAL_PLATFORM_NAME?.trim() || process.env.DEFAULT_PLATFORM_NAME?.trim() || "Sabuji";

async function emailContext(): Promise<{
  key: string | null;
  baseUrl: string | undefined;
  from: string;
  brand: string;
  appBase: string;
}> {
  const [plunkKey, plunkBaseUrl, fromEmail, platformName, appUrlSetting] = await Promise.all([
    resolveSetting("PLUNK_API_KEY"),
    resolveSetting("PLUNK_API_BASE_URL"),
    resolveSetting("EMAIL_FROM"),
    resolveSetting("PLATFORM_NAME"),
    resolveSetting("APP_URL"),
  ]);
  const configured =
    (appUrlSetting ||
      process.env.BASE_URL ||
      process.env.PORTAL_BASE_URL ||
      process.env.NEXT_PUBLIC_APP_URL)?.replace(/\/$/, "") || "";
  const appBase =
    configured && !configured.includes("railway.app") && !configured.includes("railway.internal")
      ? configured
      : publicAppOrigin();
  return {
    key: plunkKey?.trim() ?? null,
    baseUrl: plunkBaseUrl?.trim() || undefined,
    from: fromEmail || process.env.EMAIL_FROM || NEUTRAL_DEFAULT_FROM,
    brand: platformName || NEUTRAL_DEFAULT_BRAND,
    appBase,
  };
}

export type SendActionEmailInput = {
  slug: ActionEmailSlug | string;
  to: string | string[];
  variables: Record<string, string>;
};

type EmailTemplateRow = {
  subject: string;
  htmlBody: string;
  enabled: boolean;
};

async function fetchEmailTemplate(slug: string): Promise<EmailTemplateRow | null> {
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002").replace(/\/$/, "");
  try {
    const res = await internalFetch(`${platformUrl}/internal/email-template/${encodeURIComponent(slug)}`);
    if (!res.ok) return null;
    return (await res.json()) as EmailTemplateRow;
  } catch {
    return null;
  }
}

/** Fetch template from platform-service, render placeholders, send via Plunk. */
export async function sendActionEmail(input: SendActionEmailInput): Promise<boolean> {
  const template = await fetchEmailTemplate(input.slug);
  if (!template || !template.enabled) return false;

  const { key, baseUrl, from, brand } = await emailContext();
  if (!key?.trim() || !from?.trim()) {
    if (process.env.NODE_ENV === "production") {
      console.warn("[send-action-email] PLUNK_API_KEY or EMAIL_FROM missing");
    }
    return false;
  }

  const vars = { brand, ...input.variables };
  const subject = renderActionEmail(template.subject, vars);
  const html = renderActionEmail(template.htmlBody, vars);

  const result = await sendPlunkTransactional({
    apiKey: key,
    baseUrl,
    from,
    fromName: brand,
    to: input.to,
    subject,
    html,
  });
  if (!result.ok) console.error("[send-action-email] Plunk error:", result.error);
  return result.ok;
}

export function buildAppLink(appBase: string, path: string): string {
  const b = appBase.replace(/\/$/, "");
  if (!b) return "#";
  return `${b}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function getAppBase(): Promise<string> {
  const { appBase } = await emailContext();
  return appBase;
}

/** Resolve user email/name from auth-service by user id. */
export async function fetchUserById(userId: string): Promise<{ email?: string; name?: string } | null> {
  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
  try {
    const res = await internalFetch(`${authUrl}/internal/users?ids=${encodeURIComponent(userId)}`);
    if (!res.ok) return null;
    const users = (await res.json()) as { id: string; email?: string; name?: string }[];
    return users[0] ?? null;
  } catch {
    return null;
  }
}

/** Throttle content_generated emails: max one per user+client per UTC day unless batch >= 3. */
const contentEmailSent = new Map<string, string>();
let contentEmailCleanupDay = "";

function purgeStaleContentEmailEntries(currentDay: string): void {
  if (contentEmailCleanupDay === currentDay) return;
  for (const [key, storedDay] of contentEmailSent) {
    if (storedDay !== currentDay) contentEmailSent.delete(key);
  }
  contentEmailCleanupDay = currentDay;
}

export function shouldSendContentGeneratedEmail(userId: string, clientId: string, postCount: number): boolean {
  if (postCount >= 3) return true;
  const day = new Date().toISOString().slice(0, 10);
  purgeStaleContentEmailEntries(day);
  const key = `${userId}:${clientId}`;
  if (contentEmailSent.has(key)) return false;
  contentEmailSent.set(key, day);
  return true;
}

/** Notify creator + CLIENT_ADMIN stakeholders that strategy/DNA/intelligence is ready. */
export async function notifyStrategyReadyEmails(opts: {
  clientId: string;
  businessName: string;
  type: string;
  creatorUserId?: string;
  viewUrl?: string;
}): Promise<void> {
  const { clientId, businessName, type, creatorUserId } = opts;
  const appBase = await getAppBase();
  const viewUrl = opts.viewUrl ?? buildAppLink(appBase, `/dashboard/${clientId}/strategy`);

  const { prisma } = await import("./db");
  const admins = await prisma.clientStakeholder.findMany({
    where: { clientId, role: "CLIENT_ADMIN" },
    select: { userId: true },
  });
  const userIds = new Set<string>(admins.map((a) => a.userId));
  if (creatorUserId) userIds.add(creatorUserId);

  if (userIds.size === 0 && creatorUserId) userIds.add(creatorUserId);
  if (userIds.size === 0) return;

  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
  try {
    const res = await internalFetch(`${authUrl}/internal/users?ids=${[...userIds].join(",")}`);
    if (!res.ok) return;
    const users = (await res.json()) as { id: string; email?: string; name?: string }[];
    await Promise.all(
      users
        .filter((u) => u.email)
        .map((u) =>
          sendActionEmail({
            slug: "strategy_ready",
            to: u.email!,
            variables: {
              name: u.name || "there",
              brandName: businessName,
              type,
              viewUrl,
            },
          }).catch(() => false)
        )
    );
  } catch {
    /* non-fatal */
  }
}

/** Send competitor pulse complete email to agency users for a client. */
export async function notifyCompetitorPulseCompleteEmails(opts: {
  clientId: string;
  agencyId: string;
  businessName: string;
  score: string;
  competitorCount: string;
}): Promise<void> {
  const appBase = await getAppBase();
  const reportUrl = buildAppLink(appBase, `/dashboard/${opts.clientId}/competitors`);

  const authUrl = getServiceUrl("AUTH_SERVICE_URL", "http://localhost:4001");
  try {
    const usersRes = await internalFetch(`${authUrl}/internal/agency/${opts.agencyId}/users`);
    if (!usersRes.ok) return;
    const users = (await usersRes.json()) as { id: string; email?: string; name?: string }[];
    await Promise.all(
      users
        .filter((u) => u.email)
        .map((u) =>
          sendActionEmail({
            slug: "competitor_pulse_complete",
            to: u.email!,
            variables: {
              name: u.name || "there",
              brandName: opts.businessName,
              score: opts.score,
              competitorCount: opts.competitorCount,
              reportUrl,
            },
          }).catch(() => false)
        )
    );
  } catch {
    /* non-fatal */
  }
}

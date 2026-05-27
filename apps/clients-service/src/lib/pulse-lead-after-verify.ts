import crypto from "crypto";
import { getServiceUrl, svcLog } from "@sabuji/shared";
import { prisma } from "./db";
import { internalFetch } from "./internal-fetch";
import { tryDeliverPulseLeadRegistrationEmail } from "./pulse-lead-messaging";

export type PulseScanPayload = {
  id: string;
  score: number;
  breakdown: { seoScore: number; socialCoverage: number; brandCompleteness: number };
  websiteUrl: string;
};

/** Auto-approve a verified lead and issue a magic registration token. */
export async function autoApproveVerifiedPulseLead(leadId: string): Promise<{
  magicToken: string;
  status: string;
}> {
  const lead = await prisma.pulseLead.findUnique({ where: { id: leadId } });
  if (!lead) throw new Error("Lead not found");
  if (!lead.emailVerifiedAt) throw new Error("Email not verified");

  const magicToken =
    lead.magicToken && lead.status === "approved"
      ? lead.magicToken
      : crypto.randomBytes(32).toString("hex");

  const updated = await prisma.pulseLead.update({
    where: { id: leadId },
    data: {
      status: "approved",
      magicToken,
      phoneConfirmed: true,
      reviewedBy: "auto-verify",
      reviewedAt: new Date(),
    },
  });

  void tryDeliverPulseLeadRegistrationEmail(updated.id).catch((err: unknown) => {
    svcLog.error(
      "[pulse-lead-after-verify] registration email failed:",
      err instanceof Error ? err.message : err
    );
  });

  return { magicToken: updated.magicToken!, status: updated.status };
}

/** Run a Pulse prospect scan for a verified lead (internal — no public IP rate limit). */
export async function runProspectScanForLead(opts: {
  websiteUrl: string;
  email: string;
}): Promise<PulseScanPayload | null> {
  const platformUrl = getServiceUrl("PLATFORM_SERVICE_URL", "http://localhost:4002").replace(/\/$/, "");
  try {
    const r = await internalFetch(`${platformUrl}/internal/prospect-scan`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        websiteUrl: opts.websiteUrl,
        email: opts.email,
        linkLeadEmail: false,
      }),
    });
    const data = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    if (!r.ok || typeof data.id !== "string" || typeof data.score !== "number") {
      svcLog.warn("[pulse-lead-after-verify] prospect scan failed:", data.error ?? r.status);
      return null;
    }
    const breakdown = data.breakdown as PulseScanPayload["breakdown"] | undefined;
    if (!breakdown) return null;
    return {
      id: data.id,
      score: Math.round(data.score),
      breakdown,
      websiteUrl: typeof data.websiteUrl === "string" ? data.websiteUrl : opts.websiteUrl,
    };
  } catch (err) {
    svcLog.error("[pulse-lead-after-verify] prospect scan error:", err instanceof Error ? err.message : err);
    return null;
  }
}

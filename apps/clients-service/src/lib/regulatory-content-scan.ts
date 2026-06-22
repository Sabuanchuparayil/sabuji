import { getMarketData } from "@sabuji/regional-data";

export interface ComplianceFlag {
  code: string;
  severity: "warning" | "error";
  message: string;
  regulatoryBody?: string;
}

const DISCLOSURE_PATTERNS =
  /\b(#ad|#sponsored|#paidpartnership|paid partnership|advertisement|ad\s*:|sponsored by)\b/i;
const PAID_CONTENT_INDICATORS =
  /\b(#gifted|#collab|#partner|#ambassador|in partnership with|paid promotion|brand partner)\b/i;

const HEALTH_CLAIM_PATTERNS =
  /\b(cure[sd]?|guaranteed results|100%\s+effective|miracle|instant relief|clinically proven without|FDA approved)\b/i;

const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

/** Scan caption/hashtags for market-specific regulatory issues before publish. */
export function scanContentCompliance(
  marketRaw: string,
  text: string,
  opts?: { language?: string; industry?: string },
): ComplianceFlag[] {
  const md = getMarketData(marketRaw);
  if (!md) return [];

  const flags: ComplianceFlag[] = [];
  const body = text.trim();
  if (!body) return flags;

  const reg = md.regulatory;
  const bodyLower = body.toLowerCase();

  if (reg.paidPartnershipDisclosureRequired) {
    const looksPaid = PAID_CONTENT_INDICATORS.test(body) || /\bgifted\b|\bcollab\b|\bpartner\b/i.test(bodyLower);
    const hasDisclosure = DISCLOSURE_PATTERNS.test(body);
    if (looksPaid && !hasDisclosure) {
      flags.push({
        code: "disclosure_required",
        severity: "error",
        message: `${reg.registrationBody ?? "Local regulators"} require clear paid-partnership disclosure (#ad, #sponsored, or equivalent).`,
        regulatoryBody: reg.registrationBody,
      });
    }
  }

  if (reg.influencerRegistrationRequired && PAID_CONTENT_INDICATORS.test(body)) {
    flags.push({
      code: "influencer_registration",
      severity: "warning",
      message: `Influencer/paid content may require registration with ${reg.registrationBody ?? "the local media authority"}.`,
      regulatoryBody: reg.registrationBody,
    });
  }

  if (reg.arabicFirstMandate && opts?.language === "en" && !ARABIC_SCRIPT.test(body)) {
    flags.push({
      code: "arabic_first",
      severity: "warning",
      message: "Saudi audiences strongly prefer Arabic-first content. Consider adding Arabic copy or a bilingual post.",
      regulatoryBody: reg.registrationBody,
    });
  }

  const industry = (opts?.industry ?? "").toLowerCase();
  if ((marketRaw.toUpperCase() === "INDIA" || industry.includes("health")) && HEALTH_CLAIM_PATTERNS.test(body)) {
    flags.push({
      code: "health_claims",
      severity: "warning",
      message: "ASCI restricts unsubstantiated health or miracle claims in advertising. Ensure claims are evidence-backed.",
      regulatoryBody: reg.registrationBody ?? "ASCI",
    });
  }

  if (marketRaw.toUpperCase() === "UAE" && HEALTH_CLAIM_PATTERNS.test(body)) {
    flags.push({
      code: "nmc_health_claims",
      severity: "warning",
      message: "UAE NMC guidelines require substantiation for health-related marketing claims.",
      regulatoryBody: "UAE National Media Council (NMC)",
    });
  }

  for (const note of reg.notes) {
    if (/halal/i.test(note) && /\b(pork|alcohol|wine|beer)\b/i.test(bodyLower)) {
      flags.push({
        code: "halal_sensitivity",
        severity: "warning",
        message: "Content references items that may conflict with halal-sensitive audiences in this market.",
        regulatoryBody: reg.registrationBody,
      });
    }
  }

  return flags;
}

export function hasBlockingComplianceFlags(flags: ComplianceFlag[]): boolean {
  return flags.some((f) => f.severity === "error");
}

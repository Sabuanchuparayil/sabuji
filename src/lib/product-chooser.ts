import { AGENCY_PLAN_NAMES } from "@/lib/plan-names";
import { BUSINESS_TRIAL_DAYS, BUSINESS_TRIAL_LIMITS, businessSignupUrl } from "@/lib/business-product";

export type Who = "own" | "clients" | "both";
export type Focus = "posting" | "leads" | "messages";
export type OwnBrands = "1" | "2" | "3" | "4+";
export type ClientBrands = "1" | "2-5" | "6-10" | "11+";

export type Answers = {
  who: Who | null;
  focus: Focus | null;
  ownBrands: OwnBrands | null;
  clientBrands: ClientBrands | null;
  whiteLabel: boolean | null;
};

export type Recommendation = {
  product: "business" | "agency";
  plan: string;
  reason: string;
  href: string;
  cta: string;
};

export const EMPTY: Answers = { who: null, focus: null, ownBrands: null, clientBrands: null, whiteLabel: null };

const BUSINESS_PLAN_FOR_FOCUS: Record<Focus, { id: string; name: string; why: string }> = {
  posting: { id: "growth", name: "Growth", why: "strategy, a posting plan and 30 posts a month" },
  leads: { id: "scale", name: "Scale", why: "100 leads and 500 outreach emails a month, plus a pipeline" },
  messages: { id: "pro", name: "Pro", why: "a WhatsApp, Messenger and Instagram inbox with AI replies" },
};

/** Scale or Pro also cover more brands, so never recommend fewer brands than the visitor has. */
const businessPlanFor = (focus: Focus, brands: OwnBrands) => {
  if (brands === "3") return BUSINESS_PLAN_FOR_FOCUS.messages;
  if (brands === "2" && focus === "posting") return BUSINESS_PLAN_FOR_FOCUS.leads;
  return BUSINESS_PLAN_FOR_FOCUS[focus];
};

const agencyPlanFor = (brands: ClientBrands, whiteLabel: boolean): string => {
  if (whiteLabel || brands === "11+") return AGENCY_PLAN_NAMES.enterprise;
  if (brands === "6-10") return AGENCY_PLAN_NAMES.pro;
  if (brands === "2-5") return AGENCY_PLAN_NAMES.starter;
  return AGENCY_PLAN_NAMES.free;
};

export const recommend = (answers: Answers): Recommendation | null => {
  if (!answers.who) return null;
  if (answers.who === "own") {
    if (!answers.focus || !answers.ownBrands) return null;
    if (answers.ownBrands === "4+") {
      return {
        product: "agency",
        plan: AGENCY_PLAN_NAMES.starter,
        reason: "Four or more brands is past what the business plans are built for. Sabuji for agencies gives each brand its own workspace and shares AI credits across them.",
        href: "/pricing",
        cta: "See agency plans",
      };
    }
    const plan = businessPlanFor(answers.focus, answers.ownBrands);
    return {
      product: "business",
      plan: plan.name,
      reason: `Sabuji Social OS is built for one business. ${plan.name} gives you ${plan.why}. Every account starts with a ${BUSINESS_TRIAL_DAYS}-day Scale trial, no card needed (${BUSINESS_TRIAL_LIMITS.leads} leads and ${BUSINESS_TRIAL_LIMITS.emails} outreach emails during the trial).`,
      href: businessSignupUrl(plan.id),
      cta: `Start ${BUSINESS_TRIAL_DAYS}-day free trial`,
    };
  }
  if (!answers.clientBrands || answers.whiteLabel === null) return null;
  const plan = agencyPlanFor(answers.clientBrands, answers.whiteLabel);
  return {
    product: "agency",
    plan,
    reason:
      answers.who === "both"
        ? `You run client brands, so Sabuji for agencies fits. Add your own brand as one more workspace. ${plan} covers the rest.`
        : `Sabuji for agencies gives every client its own workspace, with approvals and reporting. ${plan} fits your roster.`,
    href: "/pricing",
    cta: "See agency plans",
  };
};

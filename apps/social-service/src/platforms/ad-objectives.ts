/** Objectives the dashboard sends. Native platform values pass through unchanged. */
export const UI_AD_OBJECTIVES = ["awareness", "traffic", "engagement", "leads", "conversions"] as const;

export type UiAdObjective = (typeof UI_AD_OBJECTIVES)[number];

const META: Record<UiAdObjective, string> = {
  awareness: "OUTCOME_AWARENESS",
  traffic: "OUTCOME_TRAFFIC",
  engagement: "OUTCOME_ENGAGEMENT",
  leads: "OUTCOME_LEADS",
  conversions: "OUTCOME_SALES",
};

/** Campaign-level v1 creates Search campaigns. PMax needs asset groups we don't build here. */
const GOOGLE: Record<UiAdObjective, string> = {
  awareness: "SEARCH",
  traffic: "SEARCH",
  engagement: "SEARCH",
  leads: "SEARCH",
  conversions: "SEARCH",
};

const TIKTOK: Record<UiAdObjective, string> = {
  awareness: "REACH",
  traffic: "TRAFFIC",
  engagement: "VIDEO_VIEWS",
  leads: "LEAD_GENERATION",
  conversions: "WEB_CONVERSIONS",
};

const isUiObjective = (value: string): value is UiAdObjective =>
  (UI_AD_OBJECTIVES as readonly string[]).includes(value);

/** Map a dashboard objective to the platform's native value. Unknown values pass through. */
export const mapAdObjective = (platform: string | null | undefined, objective: string): string => {
  const raw = objective.trim().toLowerCase();
  const key = raw === "sales" ? "conversions" : raw;
  if (!isUiObjective(key)) return objective;
  const p = (platform ?? "").toLowerCase();
  if (p === "google_ads") return GOOGLE[key];
  if (p === "tiktok_ads") return TIKTOK[key];
  if (p === "meta" || p === "facebook" || p === "instagram") return META[key];
  return objective;
};

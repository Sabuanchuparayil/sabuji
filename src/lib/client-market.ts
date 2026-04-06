/** Infer regional market code from client geo fields (aligned with intelligence dashboard). */
const MARKETS = ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"] as const;

export type ClientMarketInput = {
  businessLocation?: string | null;
  targetGeographies?: string[] | null;
};

export function inferMarketFromClient(c: ClientMarketInput | undefined): string {
  if (!c) return "UAE";
  const geo = (c.targetGeographies ?? []).map((g) => g.toUpperCase());
  for (const m of MARKETS) {
    if (geo.some((g) => g.includes(m) || m.includes(g))) return m;
  }
  const loc = `${c.businessLocation ?? ""}`.toLowerCase();
  if (/dubai|abu dhabi|sharjah|uae|emirates|الإمارات/.test(loc)) return "UAE";
  if (/riyadh|jeddah|saudi|ksa|السعودية/.test(loc)) return "KSA";
  if (/mumbai|delhi|bangalore|bengaluru|india|chennai|hyderabad|kolkata|pune|ahmedabad/.test(loc)) return "INDIA";
  if (/karachi|lahore|pakistan|islamabad/.test(loc)) return "PAKISTAN";
  if (/dhaka|bangladesh|chittagong/.test(loc)) return "BANGLADESH";
  if (/london|manchester|uk|england|scotland|wales|britain/.test(loc)) return "UK";
  if (/new york|california|texas|usa|united states|america|florida/.test(loc)) return "US";
  return "UAE";
}

export const MARKET_OPTIONS = [...MARKETS];

/** Single industry label for benchmark APIs when `industry` contains comma/semicolon-separated values. */
export function primaryIndustryForBenchmarks(industry: string): string {
  const s = industry.trim();
  if (!s) return s;
  const first = s.split(/[,;]/)[0]?.trim() ?? s;
  return first || s;
}

export type MarketCode =
  | "UAE"
  | "KSA"
  | "INDIA"
  | "PAKISTAN"
  | "BANGLADESH"
  | "UK"
  | "US";

export interface CulturalCalendarEntry {
  id: string;
  date: string;
  endDate?: string;
  name: string;
  type: "religious" | "national" | "shopping" | "global";
  markets: MarketCode[];
  commercialOpportunity: "very_high" | "high" | "medium" | "low";
  leadTimeDays: number;
  hashtags: string[];
}

/** Solar-date Islamic / Hindu movable feasts (verified civil dates). Extend as needed. */
const MOVABLE_DATES: Record<string, Record<number, { date: string; endDate?: string }>> = {
  ramadan: {
    2024: { date: "2024-03-11", endDate: "2024-04-09" },
    2025: { date: "2025-03-01", endDate: "2025-03-30" },
    2026: { date: "2026-02-18", endDate: "2026-03-19" },
    2027: { date: "2027-02-08", endDate: "2027-03-09" },
    2028: { date: "2028-01-28", endDate: "2028-02-26" },
    2029: { date: "2029-01-16", endDate: "2029-02-14" },
    2030: { date: "2030-01-06", endDate: "2030-02-04" },
  },
  "eid-al-fitr": {
    2024: { date: "2024-04-10" },
    2025: { date: "2025-03-31" },
    2026: { date: "2026-03-20" },
    2027: { date: "2027-03-10" },
    2028: { date: "2028-02-27" },
    2029: { date: "2029-02-15" },
    2030: { date: "2030-02-05" },
  },
  "eid-al-adha": {
    2024: { date: "2024-06-17" },
    2025: { date: "2025-06-07" },
    2026: { date: "2026-05-27" },
    2027: { date: "2027-05-17" },
    2028: { date: "2028-05-05" },
    2029: { date: "2029-04-24" },
    2030: { date: "2030-04-14" },
  },
  diwali: {
    2024: { date: "2024-11-01" },
    2025: { date: "2025-10-20" },
    2026: { date: "2026-11-08" },
    2027: { date: "2027-10-29" },
    2028: { date: "2028-10-17" },
    2029: { date: "2029-11-05" },
    2030: { date: "2030-10-26" },
  },
  holi: {
    2024: { date: "2024-03-25" },
    2025: { date: "2025-03-14" },
    2026: { date: "2026-03-03" },
    2027: { date: "2027-03-22" },
    2028: { date: "2028-03-11" },
    2029: { date: "2029-03-01" },
    2030: { date: "2030-03-20" },
  },
  onam: {
    2024: { date: "2024-09-15", endDate: "2024-09-17" },
    2025: { date: "2025-09-05", endDate: "2025-09-07" },
    2026: { date: "2026-08-26", endDate: "2026-08-28" },
    2027: { date: "2027-09-14", endDate: "2027-09-16" },
    2028: { date: "2028-09-02", endDate: "2028-09-04" },
    2029: { date: "2029-08-23", endDate: "2029-08-25" },
    2030: { date: "2030-09-11", endDate: "2030-09-13" },
  },
  pongal: {
    2024: { date: "2024-01-15", endDate: "2024-01-17" },
    2025: { date: "2025-01-14", endDate: "2025-01-16" },
    2026: { date: "2026-01-14", endDate: "2026-01-16" },
    2027: { date: "2027-01-14", endDate: "2027-01-16" },
    2028: { date: "2028-01-15", endDate: "2028-01-17" },
    2029: { date: "2029-01-14", endDate: "2029-01-16" },
    2030: { date: "2030-01-14", endDate: "2030-01-16" },
  },
};

type CalendarTemplate = {
  id: string;
  name: string;
  type: CulturalCalendarEntry["type"];
  markets: MarketCode[];
  commercialOpportunity: CulturalCalendarEntry["commercialOpportunity"];
  leadTimeDays: number;
  hashtags: string[];
  monthDay?: string;
  endMonthDay?: string;
  movableKey?: keyof typeof MOVABLE_DATES;
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** 4th Thursday of November + 1 day */
function blackFriday(year: number): string {
  const d = new Date(Date.UTC(year, 10, 1));
  let thurs = 0;
  while (d.getUTCMonth() === 10) {
    if (d.getUTCDay() === 4) thurs += 1;
    if (thurs === 4) {
      d.setUTCDate(d.getUTCDate() + 1);
      return isoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
    }
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return isoDate(year, 11, 29);
}

function cyberMonday(year: number): string {
  const bf = new Date(`${blackFriday(year)}T12:00:00Z`);
  bf.setUTCDate(bf.getUTCDate() + 3);
  return isoDate(bf.getUTCFullYear(), bf.getUTCMonth() + 1, bf.getUTCDate());
}

function whiteFriday(year: number): string {
  const bf = blackFriday(year);
  const d = new Date(`${bf}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 7);
  return isoDate(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

function resolveMovable(key: keyof typeof MOVABLE_DATES, year: number): { date: string; endDate?: string } | null {
  const row = MOVABLE_DATES[key]?.[year];
  if (row) return row;
  const years = Object.keys(MOVABLE_DATES[key] ?? {})
    .map(Number)
    .sort((a, b) => a - b);
  const nearest = years.reduce((best, y) => (Math.abs(y - year) < Math.abs(best - year) ? y : best), years[0] ?? year);
  return MOVABLE_DATES[key]?.[nearest] ?? null;
}

const CALENDAR_TEMPLATES: CalendarTemplate[] = [
  { id: "ramadan", name: "Ramadan", type: "religious", markets: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"], commercialOpportunity: "very_high", leadTimeDays: 30, hashtags: ["#Ramadan", "#RamadanOffers", "#Iftar"], movableKey: "ramadan" },
  { id: "eid-al-fitr", name: "Eid al-Fitr", type: "religious", markets: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"], commercialOpportunity: "very_high", leadTimeDays: 14, hashtags: ["#Eid", "#EidMubarak", "#EidOffers"], movableKey: "eid-al-fitr" },
  { id: "eid-al-adha", name: "Eid al-Adha", type: "religious", markets: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"], commercialOpportunity: "very_high", leadTimeDays: 14, hashtags: ["#EidAlAdha", "#EidMubarak"], movableKey: "eid-al-adha" },
  { id: "diwali", name: "Diwali", type: "religious", markets: ["INDIA", "UAE", "UK", "US"], commercialOpportunity: "very_high", leadTimeDays: 21, hashtags: ["#Diwali", "#FestivalOfLights"], movableKey: "diwali" },
  { id: "holi", name: "Holi", type: "religious", markets: ["INDIA", "UAE", "UK", "US"], commercialOpportunity: "high", leadTimeDays: 14, hashtags: ["#Holi", "#FestivalOfColors"], movableKey: "holi" },
  { id: "onam", name: "Onam", type: "religious", markets: ["INDIA", "UAE"], commercialOpportunity: "high", leadTimeDays: 14, hashtags: ["#Onam", "#Kerala"], movableKey: "onam" },
  { id: "pongal", name: "Pongal", type: "religious", markets: ["INDIA", "UAE"], commercialOpportunity: "medium", leadTimeDays: 10, hashtags: ["#Pongal", "#TamilNadu"], movableKey: "pongal" },
  { id: "new-year", name: "New Year's Day", type: "global", markets: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"], commercialOpportunity: "high", leadTimeDays: 14, hashtags: ["#NewYear", "#2026Goals"], monthDay: "01-01" },
  { id: "valentines", name: "Valentine's Day", type: "global", markets: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"], commercialOpportunity: "high", leadTimeDays: 14, hashtags: ["#ValentinesDay", "#Love"], monthDay: "02-14" },
  { id: "womens-day", name: "International Women's Day", type: "global", markets: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"], commercialOpportunity: "medium", leadTimeDays: 10, hashtags: ["#IWD", "#WomenInBusiness"], monthDay: "03-08" },
  { id: "mothers-day", name: "Mother's Day", type: "global", markets: ["UAE", "UK", "US", "INDIA"], commercialOpportunity: "high", leadTimeDays: 14, hashtags: ["#MothersDay"], monthDay: "05-11" },
  { id: "fathers-day", name: "Father's Day", type: "global", markets: ["UAE", "UK", "US", "INDIA"], commercialOpportunity: "medium", leadTimeDays: 10, hashtags: ["#FathersDay"], monthDay: "06-15" },
  { id: "back-to-school", name: "Back to School", type: "shopping", markets: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"], commercialOpportunity: "high", leadTimeDays: 21, hashtags: ["#BackToSchool"], monthDay: "08-15", endMonthDay: "09-15" },
  { id: "halloween", name: "Halloween", type: "global", markets: ["UK", "US", "UAE"], commercialOpportunity: "medium", leadTimeDays: 14, hashtags: ["#Halloween"], monthDay: "10-31" },
  { id: "singles-day", name: "Singles' Day (11.11)", type: "shopping", markets: ["UAE", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"], commercialOpportunity: "very_high", leadTimeDays: 14, hashtags: ["#SinglesDay", "#1111"], monthDay: "11-11" },
  { id: "christmas", name: "Christmas", type: "global", markets: ["UAE", "UK", "US", "INDIA"], commercialOpportunity: "very_high", leadTimeDays: 21, hashtags: ["#Christmas", "#HolidaySeason"], monthDay: "12-25" },
  { id: "boxing-day", name: "Boxing Day Sales", type: "shopping", markets: ["UK", "UAE"], commercialOpportunity: "high", leadTimeDays: 7, hashtags: ["#BoxingDay", "#Sale"], monthDay: "12-26" },
  { id: "india-republic-day", name: "Republic Day", type: "national", markets: ["INDIA"], commercialOpportunity: "medium", leadTimeDays: 10, hashtags: ["#RepublicDay", "#India"], monthDay: "01-26" },
  { id: "india-independence-day", name: "Independence Day", type: "national", markets: ["INDIA"], commercialOpportunity: "high", leadTimeDays: 10, hashtags: ["#IndependenceDay", "#India"], monthDay: "08-15" },
  { id: "gandhi-jayanti", name: "Gandhi Jayanti", type: "national", markets: ["INDIA"], commercialOpportunity: "low", leadTimeDays: 7, hashtags: ["#GandhiJayanti"], monthDay: "10-02" },
  { id: "navratri", name: "Navratri", type: "religious", markets: ["INDIA", "UAE"], commercialOpportunity: "high", leadTimeDays: 14, hashtags: ["#Navratri", "#Garba"], monthDay: "09-22", endMonthDay: "10-01" },
  { id: "baisakhi", name: "Baisakhi", type: "religious", markets: ["INDIA", "PAKISTAN", "UK"], commercialOpportunity: "medium", leadTimeDays: 10, hashtags: ["#Baisakhi", "#Vaisakhi"], monthDay: "04-14" },
  { id: "pakistan-independence-day", name: "Independence Day", type: "national", markets: ["PAKISTAN"], commercialOpportunity: "high", leadTimeDays: 10, hashtags: ["#Pakistan", "#IndependenceDay"], monthDay: "08-14" },
  { id: "pakistan-defence-day", name: "Defence Day", type: "national", markets: ["PAKISTAN"], commercialOpportunity: "medium", leadTimeDays: 7, hashtags: ["#DefenceDay", "#Pakistan"], monthDay: "09-06" },
  { id: "bangladesh-victory-day", name: "Victory Day", type: "national", markets: ["BANGLADESH"], commercialOpportunity: "high", leadTimeDays: 10, hashtags: ["#VictoryDay", "#Bangladesh"], monthDay: "12-16" },
  { id: "bangladesh-independence-day", name: "Independence Day", type: "national", markets: ["BANGLADESH"], commercialOpportunity: "high", leadTimeDays: 10, hashtags: ["#IndependenceDay", "#Bangladesh"], monthDay: "03-26" },
  { id: "uae-national-day", name: "UAE National Day", type: "national", markets: ["UAE"], commercialOpportunity: "high", leadTimeDays: 10, hashtags: ["#UAENationalDay", "#UAE"], monthDay: "12-02", endMonthDay: "12-03" },
  { id: "uae-flag-day", name: "UAE Flag Day", type: "national", markets: ["UAE"], commercialOpportunity: "medium", leadTimeDays: 7, hashtags: ["#UAEFlagDay"], monthDay: "11-03" },
  { id: "saudi-national-day", name: "Saudi National Day", type: "national", markets: ["KSA"], commercialOpportunity: "high", leadTimeDays: 10, hashtags: ["#SaudiNationalDay", "#KSA"], monthDay: "09-23" },
  { id: "saudi-founding-day", name: "Saudi Founding Day", type: "national", markets: ["KSA"], commercialOpportunity: "medium", leadTimeDays: 7, hashtags: ["#FoundingDay", "#KSA"], monthDay: "02-22" },
  { id: "dubai-shopping-festival", name: "Dubai Shopping Festival", type: "shopping", markets: ["UAE"], commercialOpportunity: "very_high", leadTimeDays: 21, hashtags: ["#DSF", "#DubaiShopping"], monthDay: "12-15", endMonthDay: "01-15" },
  { id: "amazon-prime-day", name: "Amazon Prime Day", type: "shopping", markets: ["UAE", "INDIA", "UK", "US"], commercialOpportunity: "very_high", leadTimeDays: 14, hashtags: ["#PrimeDay", "#Deals"], monthDay: "07-16", endMonthDay: "07-17" },
  { id: "ipl-season", name: "IPL Season", type: "global", markets: ["INDIA", "UAE"], commercialOpportunity: "high", leadTimeDays: 14, hashtags: ["#IPL", "#Cricket"], monthDay: "03-22", endMonthDay: "05-26" },
  { id: "cricket-world-cup-window", name: "Cricket World Cup Window", type: "global", markets: ["INDIA", "PAKISTAN", "BANGLADESH", "UAE", "UK"], commercialOpportunity: "high", leadTimeDays: 21, hashtags: ["#CricketWorldCup", "#CWC"], monthDay: "10-05", endMonthDay: "11-19" },
  { id: "super-bowl", name: "Super Bowl", type: "global", markets: ["US", "UK"], commercialOpportunity: "high", leadTimeDays: 14, hashtags: ["#SuperBowl"], monthDay: "02-09" },
  { id: "us-thanksgiving", name: "Thanksgiving", type: "global", markets: ["US"], commercialOpportunity: "high", leadTimeDays: 14, hashtags: ["#Thanksgiving"], monthDay: "11-27" },
  { id: "us-independence-day", name: "Independence Day", type: "national", markets: ["US"], commercialOpportunity: "medium", leadTimeDays: 10, hashtags: ["#FourthOfJuly", "#USA"], monthDay: "07-04" },
  { id: "uk-bank-holiday-spring", name: "UK Spring Bank Holiday", type: "national", markets: ["UK"], commercialOpportunity: "medium", leadTimeDays: 7, hashtags: ["#BankHoliday"], monthDay: "05-26" },
  { id: "earth-day", name: "Earth Day", type: "global", markets: ["UAE", "INDIA", "UK", "US"], commercialOpportunity: "medium", leadTimeDays: 10, hashtags: ["#EarthDay", "#Sustainability"], monthDay: "04-22" },
  { id: "world-cup-football-window", name: "FIFA World Cup Window", type: "global", markets: ["UAE", "KSA", "INDIA", "PAKISTAN", "BANGLADESH", "UK", "US"], commercialOpportunity: "very_high", leadTimeDays: 30, hashtags: ["#WorldCup", "#Football"], monthDay: "06-11", endMonthDay: "07-19" },
  { id: "ramadan-prep-uae", name: "Ramadan Prep Week", type: "shopping", markets: ["UAE", "KSA"], commercialOpportunity: "high", leadTimeDays: 21, hashtags: ["#RamadanPrep"], movableKey: "ramadan" },
  { id: "eid-shopping", name: "Eid Shopping Season", type: "shopping", markets: ["UAE", "KSA", "PAKISTAN", "BANGLADESH"], commercialOpportunity: "very_high", leadTimeDays: 14, hashtags: ["#EidShopping"], movableKey: "eid-al-fitr" },
  { id: "durga-puja", name: "Durga Puja", type: "religious", markets: ["INDIA", "BANGLADESH"], commercialOpportunity: "high", leadTimeDays: 14, hashtags: ["#DurgaPuja", "#Dussehra"], monthDay: "10-01", endMonthDay: "10-05" },
  { id: "karva-chauth", name: "Karva Chauth", type: "religious", markets: ["INDIA"], commercialOpportunity: "medium", leadTimeDays: 10, hashtags: ["#KarvaChauth"], monthDay: "10-17" },
  { id: "maha-shivratri", name: "Maha Shivratri", type: "religious", markets: ["INDIA"], commercialOpportunity: "medium", leadTimeDays: 10, hashtags: ["#MahaShivratri"], monthDay: "02-26" },
  { id: "eid-greeting-uae", name: "Eid Corporate Greetings", type: "global", markets: ["UAE", "KSA"], commercialOpportunity: "medium", leadTimeDays: 7, hashtags: ["#EidGreetings"], movableKey: "eid-al-fitr" },
  { id: "white-friday", name: "White Friday", type: "shopping", markets: ["UAE", "KSA"], commercialOpportunity: "very_high", leadTimeDays: 21, hashtags: ["#WhiteFriday", "#Sale"], monthDay: "11-20" },
  { id: "black-friday", name: "Black Friday", type: "shopping", markets: ["UAE", "KSA", "INDIA", "UK", "US"], commercialOpportunity: "very_high", leadTimeDays: 21, hashtags: ["#BlackFriday", "#Sale"], monthDay: "11-27" },
  { id: "cyber-monday", name: "Cyber Monday", type: "shopping", markets: ["UAE", "INDIA", "UK", "US"], commercialOpportunity: "very_high", leadTimeDays: 7, hashtags: ["#CyberMonday"], monthDay: "12-01" },
];

function applyYearToMonthDay(monthDay: string, year: number): string {
  const [m, d] = monthDay.split("-").map(Number);
  return isoDate(year, m, d);
}

function buildEntryFromTemplate(t: CalendarTemplate, year: number): CulturalCalendarEntry | null {
  if (t.movableKey) {
    const resolved = resolveMovable(t.movableKey, year);
    if (!resolved) return null;
    return {
      id: `${t.id}-${year}`,
      name: t.name,
      type: t.type,
      markets: t.markets,
      commercialOpportunity: t.commercialOpportunity,
      leadTimeDays: t.leadTimeDays,
      hashtags: t.hashtags,
      date: resolved.date,
      endDate: resolved.endDate,
    };
  }

  let date = t.monthDay ? applyYearToMonthDay(t.monthDay, year) : isoDate(year, 1, 1);
  let endDate = t.endMonthDay ? applyYearToMonthDay(t.endMonthDay, year) : undefined;

  if (t.id === "black-friday") date = blackFriday(year);
  if (t.id === "cyber-monday") date = cyberMonday(year);
  if (t.id === "white-friday") date = whiteFriday(year);
  if (t.id === "dubai-shopping-festival") {
    date = applyYearToMonthDay("12-15", year - 1);
    endDate = applyYearToMonthDay("01-15", year);
  }

  return {
    id: `${t.id}-${year}`,
    name: t.name,
    type: t.type,
    markets: t.markets,
    commercialOpportunity: t.commercialOpportunity,
    leadTimeDays: t.leadTimeDays,
    hashtags: t.hashtags,
    date,
    endDate,
  };
}

/** Build full calendar for a given year (40+ entries). */
export function buildCulturalCalendarForYear(year: number): CulturalCalendarEntry[] {
  const entries: CulturalCalendarEntry[] = [];
  for (const t of CALENDAR_TEMPLATES) {
    const e = buildEntryFromTemplate(t, year);
    if (e) entries.push(e);
  }
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

/** Upcoming events within N days from a reference date. */
export function getUpcomingCalendarEntries(
  opts: { market?: string; from?: Date; withinDays?: number; year?: number } = {},
): CulturalCalendarEntry[] {
  const from = opts.from ?? new Date();
  const withinDays = opts.withinDays ?? 90;
  const year = opts.year ?? from.getUTCFullYear();
  const entries = buildCulturalCalendarForYear(year).concat(buildCulturalCalendarForYear(year + 1));
  const market = opts.market?.toUpperCase();
  const endMs = from.getTime() + withinDays * 24 * 60 * 60 * 1000;

  return entries.filter((e) => {
    const start = new Date(`${e.date}T00:00:00Z`).getTime();
    if (start < from.getTime() - 24 * 60 * 60 * 1000 || start > endMs) return false;
    if (market && !e.markets.includes(market as MarketCode)) return false;
    return true;
  });
}

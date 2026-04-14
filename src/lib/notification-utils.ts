export type NotifCat = "all" | "system" | "content" | "billing" | "team";

export function notificationCategory(type: string): NotifCat {
  const t = type.toLowerCase();
  if (
    t.includes("credit") ||
    t.includes("bill") ||
    t.includes("plan") ||
    t.includes("subscription") ||
    t.includes("invoice") ||
    t.includes("payment")
  ) {
    return "billing";
  }
  if (t.includes("invite") || t.includes("team") || t.includes("member") || t.includes("stakeholder")) {
    return "team";
  }
  if (
    t.includes("content") ||
    t.includes("publish") ||
    t.includes("pulse") ||
    t.includes("strategy") ||
    t.includes("calendar") ||
    t.includes("draft")
  ) {
    return "content";
  }
  return "system";
}

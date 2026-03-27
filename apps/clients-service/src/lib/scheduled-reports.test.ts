import { describe, expect, it } from "vitest";
import { isReportScheduleDue, type ReportScheduleStored } from "./scheduled-reports";

describe("isReportScheduleDue", () => {
  it("weekly: runs on matching UTC weekday if not already sent this ISO week", () => {
    const monday = new Date(Date.UTC(2026, 2, 2, 12, 0, 0));
    expect(monday.getUTCDay()).toBe(1);
    const sched: ReportScheduleStored = {
      frequency: "weekly",
      dayOfWeek: 1,
      recipients: ["a@b.com"],
    };
    expect(isReportScheduleDue(sched, monday)).toBe(true);
    const schedSent: ReportScheduleStored = {
      ...sched,
      lastSentAt: monday.toISOString(),
    };
    expect(isReportScheduleDue(schedSent, monday)).toBe(false);
  });

  it("monthly: runs only on UTC day 1 once per month", () => {
    const first = new Date(Date.UTC(2026, 2, 1, 10, 0, 0));
    const sched: ReportScheduleStored = { frequency: "monthly", recipients: ["a@b.com"] };
    expect(isReportScheduleDue(sched, first)).toBe(true);
    const sentSameMonth: ReportScheduleStored = { ...sched, lastSentAt: first.toISOString() };
    expect(isReportScheduleDue(sentSameMonth, first)).toBe(false);
    const second = new Date(Date.UTC(2026, 2, 2, 10, 0, 0));
    expect(isReportScheduleDue(sched, second)).toBe(false);
  });
});

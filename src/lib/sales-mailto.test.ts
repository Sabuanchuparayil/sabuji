import { describe, expect, it } from "vitest";
import {
  ENTERPRISE_SALES_SUBJECT,
  enterprisePlanMailto,
  enterprisePlanSalesHref,
  salesContactEmail,
} from "./sales-mailto";

describe("enterprise sales compose links", () => {
  it("does not use a mailto/Gmail compose-only URL that closes the tab on discard", () => {
    const href = enterprisePlanSalesHref();
    expect(href).toContain("https://mail.google.com/mail/");
    expect(href).toContain("#inbox?compose=new");
    expect(href).toContain(`su=${encodeURIComponent(ENTERPRISE_SALES_SUBJECT)}`);
    expect(href).toContain(`to=${encodeURIComponent(salesContactEmail())}`);
    expect(href).not.toContain("source=mailto");
    expect(href).not.toContain("tf=cm");
    expect(href).not.toMatch(/^mailto:/);
  });

  it("keeps a mailto fallback for non-browser mail clients", () => {
    expect(enterprisePlanMailto()).toBe(
      `mailto:${salesContactEmail()}?subject=${encodeURIComponent(ENTERPRISE_SALES_SUBJECT)}`,
    );
  });
});

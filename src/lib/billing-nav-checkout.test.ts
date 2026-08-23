import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "@/app/api/billing/checkout-session/route";
import { GET as GET_ADDON } from "@/app/api/billing/addon-checkout/route";
import { GET as GET_SUB } from "@/app/api/billing/subscription-checkout/route";
import {
  checkoutErrorCode,
  creditPackCheckoutNavUrl,
  messageForCheckoutError,
  navigationalCheckout,
  safeBillingReturnTo,
  subscriptionCheckoutNavUrl,
  withSearchParams,
} from "./billing-nav-checkout";

describe("billing nav checkout helpers", () => {
  it("only allows known app return paths", () => {
    expect(safeBillingReturnTo("/")).toBe("/");
    expect(safeBillingReturnTo("/pricing")).toBe("/pricing");
    expect(safeBillingReturnTo("/dashboard/usage")).toBe("/dashboard/usage");
    expect(safeBillingReturnTo("https://evil.example/phish")).toBe("/pricing");
    expect(safeBillingReturnTo("/api/billing/checkout-session")).toBe("/pricing");
  });

  it("builds marketing GET checkout URLs", () => {
    expect(creditPackCheckoutNavUrl("starter_pack", "/")).toBe(
      "/api/billing/checkout-session?packId=starter_pack&returnTo=%2F",
    );
    expect(subscriptionCheckoutNavUrl("pro", "annual", "/pricing")).toContain("plan=pro");
  });

  it("never surfaces Unauthorized as a checkout error code", () => {
    expect(checkoutErrorCode(401, "Unauthorized")).toBe("checkout_failed");
    expect(messageForCheckoutError("Unauthorized")).toBe(messageForCheckoutError("checkout_failed"));
    expect(messageForCheckoutError("partner_required")).toMatch(/partner account/i);
  });

  it("appends resume query params", () => {
    expect(withSearchParams("/", { buyPack: "starter_pack" })).toBe("/?buyPack=starter_pack");
    expect(withSearchParams("/pricing", { buyPack: "growth_pack" })).toBe(
      "/pricing?buyPack=growth_pack",
    );
  });
});

describe("navigationalCheckout", () => {
  it("redirects guests to login with a page callback, not an API path", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/billing/checkout-session?packId=starter_pack&returnTo=/",
    );
    const res = await navigationalCheckout(req, {
      resumeParams: { buyPack: "starter_pack" },
      postBody: { packId: "starter_pack" },
      postHandler: async () => new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
    });
    expect(res.status).toBe(303);
    const location = res.headers.get("location") ?? "";
    expect(location).toContain("/auth/login");
    expect(location).toContain("callbackUrl=");
    expect(decodeURIComponent(location)).toContain("buyPack=starter_pack");
    expect(location).toContain("reason=purchase");
    expect(location).not.toContain("/api/billing");
  });

  it("redirects 401 from checkout POST to login instead of returning Unauthorized JSON", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/billing/checkout-session?packId=starter_pack&returnTo=/pricing",
      { headers: { cookie: "sabuji_token=stale" } },
    );
    const res = await navigationalCheckout(req, {
      resumeParams: { buyPack: "starter_pack" },
      postBody: { packId: "starter_pack" },
      postHandler: async () => new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
    });
    expect(res.status).toBe(303);
    expect(res.headers.get("location") ?? "").toContain("/auth/login");
  });

  it("forwards client IP headers so billing rate limits do not collapse to unknown", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/billing/checkout-session?packId=starter_pack&returnTo=/",
      {
        headers: {
          cookie: "sabuji_token=valid",
          "x-forwarded-for": "203.0.113.10, 10.0.0.1",
          "x-real-ip": "203.0.113.10",
        },
      },
    );
    let seen: { xf: string | null; real: string | null } | null = null;
    const res = await navigationalCheckout(req, {
      resumeParams: { buyPack: "starter_pack" },
      postBody: { packId: "starter_pack" },
      postHandler: async (postReq) => {
        seen = {
          xf: postReq.headers.get("x-forwarded-for"),
          real: postReq.headers.get("x-real-ip"),
        };
        return new Response(JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_123" }), {
          status: 200,
        });
      },
    });
    expect(res.status).toBe(303);
    expect(seen).toEqual({
      xf: "203.0.113.10, 10.0.0.1",
      real: "203.0.113.10",
    });
  });

  it("sends authenticated users to the Stripe URL", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/billing/checkout-session?packId=starter_pack&returnTo=/",
      { headers: { cookie: "sabuji_token=valid" } },
    );
    const res = await navigationalCheckout(req, {
      resumeParams: { buyPack: "starter_pack" },
      postBody: { packId: "starter_pack" },
      postHandler: async () =>
        new Response(JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_123" }), {
          status: 200,
        }),
    });
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("https://checkout.stripe.com/c/pay/cs_test_123");
  });
});

describe("GET /api/billing/checkout-session", () => {
  it("sends guests to login instead of JSON Unauthorized", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/billing/checkout-session?packId=starter_pack&returnTo=/",
    );
    const res = await GET(req);
    expect(res.status).toBe(303);
    const location = res.headers.get("location") ?? "";
    expect(location).toContain("/auth/login");
    expect(location).toContain("reason=purchase");
    expect(await res.text()).not.toMatch(/Unauthorized/i);
  });
});

describe("GET /api/billing/addon-checkout", () => {
  it("sends guests to login to add a feature instead of JSON Unauthorized", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/billing/addon-checkout?addonSlug=seo_tools&returnTo=/",
    );
    const res = await GET_ADDON(req);
    expect(res.status).toBe(303);
    const location = res.headers.get("location") ?? "";
    expect(location).toContain("/auth/login");
    expect(location).toContain("reason=purchase");
    expect(decodeURIComponent(location)).toContain("buyAddon=seo_tools");
    expect(await res.text()).not.toMatch(/Unauthorized/i);
  });
});

describe("GET /api/billing/subscription-checkout", () => {
  it("sends guests to login to subscribe instead of JSON Unauthorized", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/billing/subscription-checkout?plan=pro&interval=monthly&returnTo=/",
    );
    const res = await GET_SUB(req);
    expect(res.status).toBe(303);
    const location = res.headers.get("location") ?? "";
    expect(location).toContain("/auth/login");
    expect(location).toContain("reason=purchase");
    expect(decodeURIComponent(location)).toContain("buyPlan=pro");
    expect(await res.text()).not.toMatch(/Unauthorized/i);
  });
});

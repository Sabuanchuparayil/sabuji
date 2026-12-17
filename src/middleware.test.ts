import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "./middleware";

function req(path: string, cookies: Record<string, string> = {}): NextRequest {
  const request = new NextRequest(new URL(path, "https://app.sabuji.test"));
  for (const [name, value] of Object.entries(cookies)) request.cookies.set(name, value);
  return request;
}

function fakeJwt(payload: Record<string, unknown>): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "HS256" })}.${b64(payload)}.sig`;
}

describe("middleware portal auth", () => {
  it("lets unauthenticated stakeholders reach /portal/login", async () => {
    const res = await middleware(req("/portal/login"));
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-request-x-pathname")).toBe("/portal/login");
  });

  it("redirects unauthenticated portal visitors to the portal login", async () => {
    const res = await middleware(req("/portal/abc/approvals"));
    const location = new URL(res.headers.get("location") ?? "");
    expect(location.pathname).toBe("/portal/login");
    expect(location.searchParams.get("callbackUrl")).toBe("/portal/abc/approvals");
  });

  it("redirects expired portal sessions to the portal login", async () => {
    const token = fakeJwt({ exp: Math.floor(Date.now() / 1000) - 60 });
    const res = await middleware(req("/portal", { sabuji_token: token }));
    const location = new URL(res.headers.get("location") ?? "");
    expect(location.pathname).toBe("/portal/login");
    expect(location.searchParams.get("reason")).toBe("expired");
  });

  it("keeps agency pages on the agency login", async () => {
    const res = await middleware(req("/dashboard"));
    expect(new URL(res.headers.get("location") ?? "").pathname).toBe("/auth/login");
  });

  it("forwards x-pathname on authenticated pages", async () => {
    const token = fakeJwt({ exp: Math.floor(Date.now() / 1000) + 3600 });
    const res = await middleware(req("/portal/abc", { sabuji_token: token }));
    expect(res.headers.get("location")).toBeNull();
    expect(res.headers.get("x-middleware-request-x-pathname")).toBe("/portal/abc");
  });
});

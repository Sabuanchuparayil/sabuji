import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { sanitizeTransactionalFrom, parseEmailFromHeader } from "./transactional-email-from";
import { resolvePlunkSendUrl } from "./plunk-email";
import { resolveMailerConfig, sendTransactionalEmail, type SettingResolver } from "./transactional-mailer";

describe("sanitizeTransactionalFrom", () => {
  it("strips www. from the mailbox domain", () => {
    expect(sanitizeTransactionalFrom("noreply@www.sabujipro.com")).toBe("noreply@sabujipro.com");
    expect(sanitizeTransactionalFrom('Sabuji <noreply@www.sabujipro.com>')).toBe("Sabuji <noreply@sabujipro.com>");
  });

  it("leaves a normal address unchanged", () => {
    expect(sanitizeTransactionalFrom("Sabuji <noreply@sabujipro.com>")).toBe("Sabuji <noreply@sabujipro.com>");
  });

  it("trims empty input", () => {
    expect(sanitizeTransactionalFrom("  ")).toBe("");
    expect(sanitizeTransactionalFrom(null)).toBe("");
  });
});

describe("parseEmailFromHeader", () => {
  it("parses display-name form", () => {
    expect(parseEmailFromHeader("Sabuji <noreply@sabujipro.com>")).toEqual({
      name: "Sabuji",
      email: "noreply@sabujipro.com",
    });
  });
});

describe("resolvePlunkSendUrl", () => {
  it("defaults to api.useplunk.com/v1/send", () => {
    expect(resolvePlunkSendUrl(null)).toBe("https://api.useplunk.com/v1/send");
  });

  it("appends /v1/send to a host", () => {
    expect(resolvePlunkSendUrl("https://next-api.useplunk.com")).toBe("https://next-api.useplunk.com/v1/send");
  });

  it("accepts a /v1 base or a full send path", () => {
    expect(resolvePlunkSendUrl("https://mail.example.com/v1")).toBe("https://mail.example.com/v1/send");
    expect(resolvePlunkSendUrl("https://mail.example.com/v1/send/")).toBe("https://mail.example.com/v1/send");
  });
});

describe("resolveMailerConfig", () => {
  const resolver = (map: Record<string, string | null>): SettingResolver =>
    async (key) => map[key] ?? null;

  it("is ready when Plunk is configured and From is set", async () => {
    const cfg = await resolveMailerConfig(
      resolver({
        PLUNK_API_KEY: "sk_test",
        EMAIL_FROM: "noreply@www.sabujipro.com",
        PLATFORM_NAME: "Sabuji",
      })
    );
    expect(cfg.ready).toBe(true);
    expect(cfg.from).toBe("noreply@sabujipro.com");
    expect(cfg.plunkApiKey).toBe("sk_test");
    expect(cfg.brevoApiKey).toBeNull();
  });

  it("is not ready without a mailer key", async () => {
    const cfg = await resolveMailerConfig(resolver({ EMAIL_FROM: "a@b.com" }));
    expect(cfg.ready).toBe(false);
    expect(cfg.missing.join(" ")).toMatch(/RESEND_API_KEY/);
  });

  it("is ready when Resend is configured", async () => {
    const cfg = await resolveMailerConfig(
      resolver({
        RESEND_API_KEY: "re_test_key_value",
        EMAIL_FROM: "Sabuji <noreply@sabujipro.com>",
      }),
    );
    expect(cfg.ready).toBe(true);
    expect(cfg.resendApiKey).toBe("re_test_key_value");
  });
});

describe("sendTransactionalEmail", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string | URL) => {
        const href = String(url);
        if (href.includes("api.resend.com")) {
          return new Response(JSON.stringify({ message: "invalid api key" }), { status: 401 });
        }
        if (href.includes("brevo.com")) {
          return new Response(JSON.stringify({ message: "unauthorized" }), { status: 401 });
        }
        if (href.includes("useplunk.com")) {
          return new Response(JSON.stringify({ success: true, emails: [{ messageId: "p1" }] }), { status: 200 });
        }
        return new Response("not found", { status: 404 });
      })
    );
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("falls back to Plunk when Brevo is missing", async () => {
    const result = await sendTransactionalEmail(
      {
        resendApiKey: null,
        brevoApiKey: null,
        plunkApiKey: "sk_test",
        plunkBaseUrl: null,
        from: "noreply@sabujipro.com",
        brand: "Sabuji",
        ready: true,
        missing: [],
      },
      { to: "user@example.com", subject: "Code", html: "<p>1</p>" }
    );
    expect(result.ok).toBe(true);
    expect(result.provider).toBe("plunk");
    const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}")) as { subscribed?: boolean };
    expect(body.subscribed).toBe(false);
  });

  it("retries Plunk without From when the domain is unverified", async () => {
    const fetchMock = vi.fn(async (_url: string | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as { from?: string };
      if (body.from) {
        return new Response(
          JSON.stringify({ success: false, error: { message: 'Domain "sabujipro.com" is not verified.' } }),
          { status: 400 }
        );
      }
      return new Response(JSON.stringify({ success: true, emails: [{ messageId: "p2" }] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendTransactionalEmail(
      {
        resendApiKey: null,
        brevoApiKey: null,
        plunkApiKey: "sk_test",
        plunkBaseUrl: null,
        from: "noreply@sabujipro.com",
        brand: "Sabuji",
        ready: true,
        missing: [],
      },
      { to: "user@example.com", subject: "Code", html: "<p>1</p>" }
    );
    expect(result.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("sends through Resend first when the key is set", async () => {
    const fetchMock = vi.fn(async (url: string | URL, _init?: RequestInit) => {
      if (String(url).includes("api.resend.com")) {
        return new Response(JSON.stringify({ id: "re_msg_1" }), { status: 200 });
      }
      return new Response("unexpected", { status: 500 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendTransactionalEmail(
      {
        resendApiKey: "re_test",
        brevoApiKey: "brevo",
        plunkApiKey: "plunk",
        plunkBaseUrl: null,
        from: "Sabuji <noreply@sabujipro.com>",
        brand: "Sabuji",
        ready: true,
        missing: [],
      },
      { to: "user@example.com", subject: "Code", html: "<p>1</p>" },
    );
    expect(result).toMatchObject({ ok: true, provider: "resend", id: "re_msg_1" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    const body = JSON.parse(String(init?.body ?? "{}")) as {
      from?: string;
      to?: string[];
    };
    expect(body.from).toBe("Sabuji <noreply@sabujipro.com>");
    expect(body.to).toEqual(["user@example.com"]);
  });
});

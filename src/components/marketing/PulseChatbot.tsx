"use client";

import { CANONICAL_SITE_ORIGIN, DEFAULT_PULSE_AGENT_NAMES } from "@sabuji/shared";
import { normalizeMarketingWebsiteUrl, normalizeMarketingSocialProfileUrl } from '@/lib/public-url-validation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { SabujiLogo } from "@/components/ui/SabujiLogo";
import { BRAND_INDUSTRY_OPTIONS } from "@/lib/industry-options";
import { notify } from "@/lib/notify";
import { gtagEvent } from "@/lib/analytics/gtag";
import { parseScanFindings } from "@/lib/prospect-scan-findings";

const FALLBACK_AGENT_NAMES = [...DEFAULT_PULSE_AGENT_NAMES];

const COUNTRIES: { label: string; value: string; code: string }[] = [
  { label: "UAE", value: "UAE", code: "+971" },
  { label: "India", value: "INDIA", code: "+91" },
  { label: "KSA", value: "KSA", code: "+966" },
  { label: "UK", value: "UK", code: "+44" },
  { label: "US", value: "US", code: "+1" },
  { label: "Pakistan", value: "PAKISTAN", code: "+92" },
  { label: "Bangladesh", value: "BANGLADESH", code: "+880" },
  { label: "Other", value: "OTHER", code: "" },
];

type Step =
  | "closed"
  | "name"
  | "business"
  | "website"
  | "industry"
  | "email"
  | "phone"
  | "businessType"
  | "submitting"
  | "email-otp"
  | "done";

const DISPOSABLE_BLOCK = new Set([
  "yopmail.com",
  "guerrillamail.com",
  "tempmail.com",
  "mailinator.com",
  "throwaway.email",
  "temp-mail.org",
  "10minutemail.com",
  "trashmail.com",
  "sharklasers.com",
  "guerrillamailblock.com",
  "grr.la",
  "dispostable.com",
  "maildrop.cc",
  "fakeinbox.com",
  "tempail.com",
  "tempr.email",
  "discard.email",
  "mailnesia.com",
  "getnada.com",
]);

function isDisposable(email: string): boolean {
  const at = email.lastIndexOf("@");
  if (at < 0) return false;
  return DISPOSABLE_BLOCK.has(email.slice(at + 1).toLowerCase());
}

function maskEmailForUi(emailRaw: string): string {
  const email = emailRaw.trim().toLowerCase();
  const at = email.indexOf("@");
  if (at < 1) return "***";
  const user = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (!domain) return "***";
  const head = user.slice(0, 2);
  return `${head}${user.length > 2 ? "…" : ""}@${domain}`;
}

/** Only same-origin HTTPS registration links are echoed into chat transcript. */
function trustedRegistrationPath(canonicalOrigin: string, candidate: unknown): string | null {
  if (typeof candidate !== "string") return null;
  const trimmed = candidate.trim();
  if (trimmed.length > 4096) return null;
  let base: URL;
  try {
    const raw = /^https?:\/\//i.test(canonicalOrigin) ? canonicalOrigin : `https://${canonicalOrigin}`;
    base = new URL(raw);
  } catch {
    return null;
  }
  let u: URL;
  try {
    u = new URL(trimmed);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.hostname.toLowerCase() !== base.hostname.toLowerCase()) return null;
  const pathQuery = `${u.pathname}${u.search}`;
  return pathQuery.length ? pathQuery : "/";
}

type PulseScanResult = {
  id: string;
  score: number;
  breakdown: { seoScore: number; socialCoverage: number; brandCompleteness: number };
  quickWins: string[];
  websiteUrl?: string;
};

const CHAT_QUICK_WINS = 3;

function pulseScoreColor(score: number): string {
  if (score >= 70) return "text-emerald-400";
  if (score >= 40) return "text-amber-400";
  return "text-rose-400";
}

function formatPulseScanMessage(name: string, scan: PulseScanResult): string {
  const b = scan.breakdown;
  const lines = [
    `Your Pulse Score for ${scan.websiteUrl ?? "your site"} is ${scan.score}/100.`,
    `• SEO: ${b.seoScore}/100`,
    `• Social presence: ${b.socialCoverage}/100`,
    `• Brand completeness: ${b.brandCompleteness}/100`,
  ];
  const wins = scan.quickWins.slice(0, CHAT_QUICK_WINS);
  if (wins.length > 0) {
    lines.push("", "Quick wins for your site:", ...wins.map((w, i) => `${i + 1}. ${w}`));
  }
  if (scan.score < 70) {
    lines.push("There's room to improve — register free to unlock the full report and action plan.");
  } else {
    lines.push("Strong foundation — register free to unlock deeper competitive insights.");
  }
  return lines.join("\n");
}

/** Render bot chat text with clickable https links and safe word breaking for long URLs. */
function renderChatText(text: string, linkify: boolean): ReactNode {
  if (!linkify) return text;
  const urlRe = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRe);
  if (parts.length === 1) return text;
  return parts.map((part, i) => {
    if (/^https?:\/\//.test(part)) {
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-400 underline underline-offset-2 break-all hover:text-sky-300"
        >
          {part}
        </a>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function PulseChatbot() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("closed");
  const [agentName, setAgentName] = useState("Assistant");
  const [agentPool, setAgentPool] = useState<string[]>(FALLBACK_AGENT_NAMES);
  const sessionId = useMemo(() => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `sess-${Date.now()}`), []);

  useEffect(() => {
    fetch("/api/public/pulse-chatbot-config")
      .then((r) => r.json())
      .then((d: { agentNames?: unknown }) => {
        const names = d.agentNames;
        if (Array.isArray(names) && names.length > 0 && names.every((x) => typeof x === "string" && String(x).trim().length > 0)) {
          setAgentPool(names.map((s) => String(s).trim()));
        }
      })
      .catch(() => {
        notify.error("Could not load chat assistant settings");
      });
  }, []);

  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [socialUrl, setSocialUrl] = useState("");
  const [skippedSite, setSkippedSite] = useState(false);
  const [industry, setIndustry] = useState("");
  const [country, setCountry] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [businessType, setBusinessType] = useState<"agency" | "business_owner" | "">("");
  const [emailOtpInput, setEmailOtpInput] = useState("");
  const [otpSending, setOtpSending] = useState(false);
  const [otpResendSeconds, setOtpResendSeconds] = useState(0);
  const [error, setError] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<{ role: "bot" | "user"; text: string }[]>([]);
  const [chatBusy, setChatBusy] = useState(false);
  /** True after email is verified (6-digit OTP or legacy flows). */
  const [pulseChatEnabled, setPulseChatEnabled] = useState(false);
  const [registrationPath, setRegistrationPath] = useState<string | null>(null);
  const [pulseScanResult, setPulseScanResult] = useState<PulseScanResult | null>(null);
  const [scanRunning, setScanRunning] = useState(false);
  const confirmHandled = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const countryMeta = useMemo(
    () => COUNTRIES.find((c) => c.value === country) ?? { label: "Country / region", value: "", code: "" },
    [country],
  );

  const chatFieldClass =
    "w-full rounded-lg border px-3 py-2 bg-[var(--background-tertiary)] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] border-[var(--border)] [&>option]:bg-[var(--background-card)] [&>option]:text-[var(--foreground)]";
  const chatChoiceClass = (selected: boolean) =>
    selected
      ? "w-full py-2.5 rounded-lg text-sm font-medium border transition-all bg-indigo-600 text-white border-indigo-600"
      : "w-full py-2.5 rounded-lg text-sm font-medium border transition-all bg-[var(--background-tertiary)] text-[var(--foreground)] border-[var(--border)] hover:border-[var(--primary)]";

  const closeChat = () => {
    setOpen(false);
    setStep("closed");
    setChatMessages([]);
    confirmHandled.current = false;
    setPulseChatEnabled(false);
    setRegistrationPath(null);
    setPulseScanResult(null);
    setScanRunning(false);
  };

  useEffect(() => {
    if (step !== "email-otp" || otpResendSeconds <= 0) return;
    const t = setTimeout(() => setOtpResendSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [step, otpResendSeconds]);

  const openChat = useCallback((prefillWebsite?: string, prefillSocial?: string) => {
    const pool = agentPool.length > 0 ? agentPool : FALLBACK_AGENT_NAMES;
    const a = pool[Math.floor(Math.random() * pool.length)]!;
    setAgentName(a);
    setChatMessages([
      {
        role: "bot",
        text: `Hi! I'm ${a} from Sabuji. I'd love to help you get a free Pulse Check for your business. May I know your name?`,
      },
    ]);
    setOpen(true);
    setStep("name");
    setError("");
    confirmHandled.current = false;
    setPulseChatEnabled(false);
    setRegistrationPath(null);
    setPulseScanResult(null);
    setScanRunning(false);
    setEmailOtpInput("");
    setOtpResendSeconds(0);
    if (typeof prefillWebsite === "string" && prefillWebsite.trim().length > 0) {
      setWebsiteUrl(prefillWebsite.trim().slice(0, 200));
    }
    if (typeof prefillSocial === "string" && prefillSocial.trim().length > 0) {
      setSocialUrl(prefillSocial.trim().slice(0, 200));
    }
  }, [agentPool]);

  useEffect(() => {
    const h = (e: Event) => {
      const detail = (e as CustomEvent).detail as { website?: unknown; social?: unknown } | undefined;
      const website = typeof detail?.website === "string" ? detail.website : undefined;
      const social = typeof detail?.social === "string" ? detail.social : undefined;
      openChat(website, social);
    };
    window.addEventListener("open-pulse-chatbot", h);
    return () => window.removeEventListener("open-pulse-chatbot", h);
  }, [openChat]);

  const pushBot = useCallback((text: string) => {
    setChatMessages((m) => [...m, { role: "bot", text }]);
  }, []);

  /** Show the visitor's answer as a user bubble, then the bot's next line (wizard steps were bot-only before). */
  const appendExchange = useCallback((userText: string, botText: string) => {
    const u = userText.trim();
    setChatMessages((m) => [...m, { role: "user", text: u }, { role: "bot", text: botText }]);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chatMessages, step]);

  const canContinueWebsite = (): boolean => {
    if (skippedSite) {
      if (socialUrl.trim().length === 0) return false;
      return normalizeMarketingSocialProfileUrl(socialUrl).ok;
    }
    if (websiteUrl.trim().length === 0) return false;
    return normalizeMarketingWebsiteUrl(websiteUrl).ok;
  };

  const validatePhone = (): boolean => {
    const digits = phone.replace(/\D/g, "");
    if (country === "OTHER") return digits.length >= 8 && digits.length <= 15;
    const rule: Record<string, number> = {
      UAE: 9,
      INDIA: 10,
      KSA: 9,
      UK: 10,
      US: 10,
      PAKISTAN: 10,
      BANGLADESH: 10,
    };
    const n = (Object.prototype.hasOwnProperty.call(rule, country) ? rule[country as keyof typeof rule] : null) ?? 10;
    return digits.length === n;
  };

  const submitLead = async () => {
    let websitePayload = "";
    let socialPayload = "";
    if (skippedSite) {
      const sn = normalizeMarketingSocialProfileUrl(socialUrl);
      if (!sn.ok) {
        setError(sn.error);
        return;
      }
      socialPayload = sn.url;
    } else {
      const wn = normalizeMarketingWebsiteUrl(websiteUrl);
      if (!wn.ok) {
        setError(wn.error);
        return;
      }
      websitePayload = wn.url;
    }
    setChatMessages((m) => [
      ...m,
      {
        role: "user",
        text: businessType === "agency" ? "SMM Agency" : "Business Owner",
      },
    ]);
    setStep("submitting");
    setError("");
    gtagEvent("pulse_check_start", { source: "chatbot" });
    try {
      const res = await fetch("/api/public/pulse-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: countryMeta.code ? `${countryMeta.code}${phone.replace(/\D/g, "")}` : `+${phone.replace(/\D/g, "")}`,
          businessName: businessName.trim(),
          websiteUrl: websitePayload,
          socialUrl: socialPayload,
          industry,
          country,
          countryCode: countryMeta.code,
          businessType,
          agentName,
          sessionId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Something went wrong");
        setStep("businessType");
        return;
      }
      setPulseChatEnabled(false);
      setEmailOtpInput("");
      setOtpResendSeconds(60);
      const otpRes = await fetch("/api/public/pulse-leads/send-email-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          email: email.trim().toLowerCase(),
        }),
      });
      const otpData = await otpRes.json().catch(() => ({}));
      if (!otpRes.ok) {
        pushBot(
          `${name.trim()}, we saved your request but couldn't send a verification code: ${typeof otpData.error === "string" ? otpData.error : "please try Resend."} Tap Resend code below.`
        );
      } else {
        pushBot(
          `${name.trim()}, we've sent a 6-digit code to ${maskEmailForUi(email)}. Enter it below to verify your email (check spam).`
        );
      }
      setStep("email-otp");
    } catch {
      setError("Network error. Please try again.");
      setStep("businessType");
    }
  };

  const sendEmailOtpToLead = async (): Promise<{ ok: boolean; errorMsg?: string }> => {
    const r = await fetch("/api/public/pulse-leads/send-email-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        email: email.trim().toLowerCase(),
      }),
    });
    if (r.ok) return { ok: true };
    const d = await r.json().catch(() => ({}));
    return { ok: false, errorMsg: typeof d.error === "string" ? d.error : undefined };
  };

  const skipEmailVerification = useCallback(() => {
    if (confirmHandled.current) return;
    confirmHandled.current = true;
    setPulseChatEnabled(false);
    setChatMessages((m) => [
      ...m,
      {
        role: "bot",
        text: `No problem — you can skip verification for now. Our team will still review your request and contact you at ${email.trim()} within 48 hours.\n\n— ${agentName}, Sabuji`,
      },
    ]);
    setStep("done");
  }, [email, agentName]);

  const verifyEmailOtp = async () => {
    const otp = emailOtpInput.replace(/\D/g, "");
    if (otp.length !== 6) {
      setError("Enter the 6-digit code from your email.");
      return;
    }
    setError("");
    setOtpSending(true);
    try {
      const r = await fetch("/api/public/pulse-leads/verify-email-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          email: email.trim().toLowerCase(),
          otp,
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(typeof d.error === "string" ? d.error : "Verification failed");
        return;
      }
      confirmHandled.current = true;
      setPulseChatEnabled(true);
      const safePath = trustedRegistrationPath(CANONICAL_SITE_ORIGIN, d.registrationUrl);
      setRegistrationPath(safePath);

      let scan: PulseScanResult | null = null;
      if (d.pulseScan && typeof d.pulseScan === "object") {
        const ps = d.pulseScan as Record<string, unknown>;
        const breakdown = ps.breakdown as Record<string, unknown> | undefined;
        if (
          typeof ps.id === "string" &&
          typeof ps.score === "number" &&
          breakdown &&
          typeof breakdown.seoScore === "number" &&
          typeof breakdown.socialCoverage === "number" &&
          typeof breakdown.brandCompleteness === "number"
        ) {
          scan = {
            id: ps.id,
            score: Math.round(ps.score),
            breakdown: {
              seoScore: breakdown.seoScore,
              socialCoverage: breakdown.socialCoverage,
              brandCompleteness: breakdown.brandCompleteness,
            },
            quickWins: parseScanFindings(breakdown).quickWins,
            websiteUrl: typeof ps.websiteUrl === "string" ? ps.websiteUrl : undefined,
          };
        }
      }
      setPulseScanResult(scan);
      setScanRunning(!scan && !skippedSite && !!websiteUrl.trim());

      const siteHost = CANONICAL_SITE_ORIGIN.replace(/^https?:\/\//, "");
      let message = `You're verified, ${name.trim()}!`;
      if (scan) {
        message += `\n\n${formatPulseScanMessage(name.trim(), scan)}`;
      } else if (!skippedSite && websiteUrl.trim()) {
        message += `\n\nWe're running your Pulse Check now — results will appear below.`;
      } else if (skippedSite) {
        message += `\n\nWe saved your social profile. Register free to unlock your full Pulse report.`;
      } else {
        message += `\n\nRegister free to unlock your full Pulse report and dashboard.`;
      }
      if (safePath) {
        message += `\n\nWhen you're ready to register, tap the button below.`;
      } else {
        message += `\n\nVisit ${siteHost} to get started.`;
      }
      message += `\n\n— ${agentName}, Sabuji`;
      pushBot(message);
      gtagEvent("pulse_check_complete", { source: "chatbot" });
      setStep("done");

      if (!scan && !skippedSite && websiteUrl.trim()) {
        const wn = normalizeMarketingWebsiteUrl(websiteUrl);
        if (wn.ok) {
          void fetch("/api/public/prospect-scan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              websiteUrl: wn.url,
              email: email.trim().toLowerCase(),
            }),
          })
            .then((r) => r.json().catch(() => ({})))
            .then((scanData: Record<string, unknown>) => {
              if (
                typeof scanData.id === "string" &&
                typeof scanData.score === "number" &&
                scanData.breakdown &&
                typeof scanData.breakdown === "object"
              ) {
                const b = scanData.breakdown as Record<string, unknown>;
                const score = (v: unknown) => (typeof v === "number" ? v : 0);
                const result: PulseScanResult = {
                  id: scanData.id,
                  score: Math.round(scanData.score),
                  breakdown: {
                    seoScore: score(b.seoScore),
                    socialCoverage: score(b.socialCoverage),
                    brandCompleteness: score(b.brandCompleteness),
                  },
                  quickWins: parseScanFindings(b).quickWins,
                  websiteUrl: wn.url,
                };
                setPulseScanResult(result);
                pushBot(formatPulseScanMessage(name.trim(), result));
              }
            })
            .finally(() => setScanRunning(false));
        } else {
          setScanRunning(false);
        }
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setOtpSending(false);
    }
  };

  const sendChat = async () => {
    const tRaw = [...chatInput.trim()].filter((ch) => {
      const cp = ch.codePointAt(0)!;
      return cp >= 32 && cp !== 127;
    }).join('');
    const t = tRaw;
    if (!t || chatBusy) return;
    setChatMessages((m) => [...m, { role: "user", text: t }]);
    setChatInput("");
    setChatBusy(true);
    try {
      const r = await fetch("/api/public/pulse-leads/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, message: t }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && typeof d.reply === "string") {
        setChatMessages((m) => [...m, { role: "bot", text: d.reply }]);
      } else {
        setChatMessages((m) => [
          ...m,
          {
            role: "bot",
            text: `I couldn't answer that right now. Try again, or visit ${CANONICAL_SITE_ORIGIN} for details.`,
          },
        ]);
      }
    } finally {
      setChatBusy(false);
    }
  };

  if (!open) {
    return (
      <>
        <style>{`
          .float-cta{display:flex;align-items:center;gap:12px;padding:13px 20px 13px 14px;background:var(--background-card);border:1px solid rgba(55,189,248,0.3);border-radius:100px;cursor:pointer;text-decoration:none;box-shadow:0 8px 32px rgba(18,64,171,0.25);transition:all .25s cubic-bezier(.34,1.56,.64,1);opacity:0;transform:translateY(20px);animation:fcta-enter .5s cubic-bezier(.34,1.56,.64,1) 2s forwards}
          .float-cta:hover{transform:scale(1.04) translateY(-2px);box-shadow:0 12px 40px rgba(18,64,171,0.35)}
          @keyframes fcta-enter{to{opacity:1;transform:translateY(0)}}
          .fcta-ring{position:absolute;inset:-6px;border-radius:100px;border:1.5px solid rgba(55,189,248,0.25);animation:ring-pulse 2.5s ease-in-out infinite}
          .fcta-ring-2{animation-delay:1.25s}
          @keyframes ring-pulse{0%,100%{opacity:0;transform:scale(1)}40%{opacity:1}70%{opacity:0;transform:scale(1.08)}}
        `}</style>
        <button
          type="button"
          onClick={() => openChat()}
          className="float-cta fixed bottom-20 right-6 sm:bottom-24 z-[990]"
          aria-label="Open free Pulse Check chat"
        >
          <div className="fcta-ring" />
          <div className="fcta-ring fcta-ring-2" />
          <SabujiLogo size={32} id="fcta" />
          <div className="flex flex-col gap-px">
            <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--foreground)", whiteSpace: "nowrap" }}>Free Pulse Check</span>
            <span style={{ fontSize: "10px", color: "var(--subtle-foreground)", letterSpacing: "0.04em" }}>30 seconds · no card</span>
          </div>
          <span style={{ fontSize: "14px", color: "#38BDF8", fontWeight: 600 }}>→</span>
        </button>
      </>
    );
  }

  return (
    <div
      className="fixed right-6 z-[1000] flex flex-col w-[min(100vw-2rem,420px)] rounded-2xl border shadow-2xl overflow-hidden"
      style={{
        background: "var(--background-card)",
        borderColor: "var(--border)",
        bottom: "1.5rem",
        top: "calc(68px + 1rem)",
        maxHeight: "calc(100vh - 68px - 2.5rem)",
        height: "min(560px, calc(100vh - 68px - 2.5rem))",
      }}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b shrink-0" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center gap-2">
          <SabujiLogo size={28} id="pulse-chatbot" />
          <div>
            <p className="text-sm font-semibold" style={{ color: "var(--foreground)" }}>
              {agentName}
            </p>
            <p className="text-xs" style={{ color: "var(--subtle-foreground)" }}>
              Sabuji Pulse
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={closeChat}
          className="text-[var(--foreground)] hover:text-[var(--primary)] text-2xl leading-none px-2"
          aria-label="Close chat"
        >
          ×
        </button>
      </div>

      <div ref={scrollRef} role="log" aria-live="polite" className="flex-1 overflow-y-auto p-3 space-y-2 text-sm min-h-0">
        {chatMessages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[90%] rounded-xl px-3 py-2 whitespace-pre-wrap break-words ${m.role === "user" ? "bg-indigo-600 text-white" : "bg-[var(--background-tertiary)] text-[var(--foreground)] border border-[var(--border)]"}`}
            >
              {renderChatText(m.text, m.role === "bot")}
            </div>
          </div>
        ))}

        {step === "name" && (
          <div className="flex gap-2 mt-2">
            <input
              id="pulse-chat-name"
              aria-label="Your name"
              className={`flex-1 ${chatFieldClass}`}
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || !name.trim()) return;
                e.preventDefault();
                appendExchange(name.trim(), `Nice to meet you, ${name.trim()}! What's the name of your business or brand?`);
                setStep("business");
              }}
            />
            <button
              type="button"
              className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm"
              disabled={!name.trim()}
              onClick={() => {
                appendExchange(name.trim(), `Nice to meet you, ${name.trim()}! What's the name of your business or brand?`);
                setStep("business");
              }}
            >
              Next
            </button>
          </div>
        )}

        {step === "business" && (
          <div className="flex gap-2 mt-2">
            <input
              className={`flex-1 ${chatFieldClass}`}
              placeholder="Business name"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
            />
            <button
              type="button"
              className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm"
              disabled={!businessName.trim()}
              onClick={() => {
                appendExchange(businessName.trim(), `Thanks, ${name.trim()}! Share your website URL (or skip if you don't have one).`);
                setStep("website");
              }}
            >
              Next
            </button>
          </div>
        )}

        {step === "website" && (
          <div className="space-y-2 mt-2">
            <input
              className={chatFieldClass}
              placeholder="https://..."
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              disabled={skippedSite}
            />
            {!skippedSite && (
              <button
                type="button"
                className="w-full text-sm font-medium text-[var(--primary)] underline underline-offset-2 py-1.5"
                onClick={() => {
                  setSkippedSite(true);
                  appendExchange("Skip — I don't have a website", "No problem — share a social profile URL (Instagram, Facebook, or LinkedIn).");
                }}
              >
                Skip — I don&apos;t have a website
              </button>
            )}
            {skippedSite && (
              <input
                className={chatFieldClass}
                placeholder="Social profile URL"
                value={socialUrl}
                onChange={(e) => setSocialUrl(e.target.value)}
              />
            )}
            <button
              type="button"
              className="w-full py-2 rounded-lg bg-indigo-600 text-white text-sm disabled:opacity-50"
              disabled={!canContinueWebsite()}
              onClick={() => {
                if (!canContinueWebsite()) {
                  setError(skippedSite ? "Enter a valid https social profile URL (Instagram, Facebook, LinkedIn, X, TikTok, or YouTube)." : "Enter a valid public website URL (http or https).");
                  return;
                }
                setError("");
                const link = skippedSite ? socialUrl.trim() : websiteUrl.trim();
                appendExchange(link, "Pick your industry and country.");
                setStep("industry");
              }}
            >
              Continue
            </button>
            {error && step === "website" && <p className="text-xs text-amber-400">{error}</p>}
          </div>
        )}

        {step === "industry" && (
          <div className="space-y-2 mt-2">
            <select className={chatFieldClass} value={industry} onChange={(e) => setIndustry(e.target.value)}>
              <option value="">Select industry</option>
              {BRAND_INDUSTRY_OPTIONS.map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
            <select className={chatFieldClass} value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="">Select country</option>
              {COUNTRIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="w-full py-2 rounded-lg bg-indigo-600 text-white text-sm"
              disabled={!industry || !country}
              onClick={() => {
                appendExchange(
                  `${industry} · ${countryMeta.label}`,
                  `What's your email, ${name.trim()}? We'll send your access link there.`
                );
                setStep("email");
              }}
            >
              Next
            </button>
          </div>
        )}

        {step === "email" && (
          <div className="flex gap-2 mt-2">
            <input
              id="pulse-chat-email"
              aria-label="Email address"
              className={`flex-1 ${chatFieldClass}`}
              type="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button
              type="button"
              className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm"
              onClick={() => {
                const trimmed = email.trim();
                if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
                  setError("Please enter a valid email address.");
                  return;
                }
                if (isDisposable(trimmed)) {
                  setError("Please use a business or personal email — not a temporary inbox.");
                  return;
                }
                setError("");
                appendExchange(
                  email.trim(),
                  `And your mobile number, ${name.trim()}? (${countryMeta.label}, national digits only)`
                );
                setStep("phone");
              }}
            >
              Next
            </button>
            {error && step === "email" && <p className="text-xs text-amber-400">{error}</p>}
          </div>
        )}

        {step === "phone" && (
          <div className="space-y-2 mt-2">
            <div className="flex gap-2 items-center">
              <span className="text-xs text-[var(--muted-foreground)] w-14">{countryMeta.code || "+"}</span>
              <input
                className={`flex-1 ${chatFieldClass}`}
                placeholder="Mobile number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            {error && <p className="text-xs text-amber-400">{error}</p>}
            <button
              type="button"
              className="w-full py-2 rounded-lg bg-indigo-600 text-white text-sm"
              onClick={() => {
                if (!validatePhone()) {
                  setError("Please check the number of digits for your country.");
                  return;
                }
                setError("");
                const phoneDisplay = `${countryMeta.code ? `${countryMeta.code} ` : ""}${phone.replace(/\D/g, "")}`;
                appendExchange(
                  phoneDisplay,
                  "One last question — are you a social media marketing agency or a business owner?"
                );
                setStep("businessType");
              }}
            >
              Next
            </button>
          </div>
        )}

        {step === "businessType" && (
          <div className="space-y-2 mt-2">
            {error && <p className="text-xs text-amber-400">{error}</p>}
            <button
              type="button"
              className={chatChoiceClass(businessType === "agency")}
              onClick={() => setBusinessType("agency")}
            >
              SMM Agency
            </button>
            <button
              type="button"
              className={chatChoiceClass(businessType === "business_owner")}
              onClick={() => setBusinessType("business_owner")}
            >
              Business Owner
            </button>
            <button
              type="button"
              className="w-full py-2 rounded-lg bg-indigo-600 text-white text-sm disabled:opacity-50"
              disabled={!businessType}
              onClick={() => void submitLead()}
            >
              Submit &amp; verify email
            </button>
          </div>
        )}

        {step === "submitting" && <p className="text-xs text-[var(--muted-foreground)]">Saving…</p>}

        {step === "email-otp" && (
          <div className="space-y-2 mt-2">
            <p className="text-xs text-[var(--muted-foreground)] px-1">
              Code sent to {maskEmailForUi(email)}. Do not forward or share codes from unknown callers—Sabuji will never phone you for this OTP.
            </p>
            <input
              id="pulse-chat-otp"
              aria-label="6-digit verification code"
              className={`${chatFieldClass} tracking-widest text-center text-lg`}
              placeholder="6-digit code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={8}
              value={emailOtpInput}
              onChange={(e) => setEmailOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
            {error && <p className="text-xs text-amber-400">{error}</p>}
            <button
              type="button"
              disabled={otpSending}
              className="w-full py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-medium disabled:opacity-50"
              onClick={() => void verifyEmailOtp()}
            >
              {otpSending ? "Verifying…" : "Verify code"}
            </button>
            <button
              type="button"
              disabled={otpResendSeconds > 0 || otpSending}
              onClick={async () => {
                setError("");
                setOtpSending(true);
                const result = await sendEmailOtpToLead();
                setOtpSending(false);
                if (result.ok) {
                  setOtpResendSeconds(60);
                  pushBot("We sent a new code to your email.");
                } else {
                  setError(result.errorMsg ?? "Could not resend. Try again shortly.");
                }
              }}
              className="w-full text-center text-sm font-medium text-[var(--primary)] hover:underline disabled:opacity-50 disabled:no-underline"
            >
              {otpResendSeconds > 0 ? `Resend code in ${otpResendSeconds}s` : "Resend code"}
            </button>
            <button
              type="button"
              onClick={() => skipEmailVerification()}
              className="w-full text-center text-sm font-medium text-[var(--foreground)] underline hover:text-[var(--primary)]"
            >
              Skip for now — contact me later
            </button>
          </div>
        )}

        {step === "done" && pulseChatEnabled && (
          <div className="mt-2 space-y-3 border-t border-[var(--border)] pt-3">
            {registrationPath && (
              <a
                href={registrationPath}
                className="block w-full py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold text-center hover:bg-indigo-500 transition-colors"
              >
                Create your free account →
              </a>
            )}
            {scanRunning && (
              <p className="text-xs text-[var(--muted-foreground)] animate-pulse">Running your Pulse Check…</p>
            )}
            {pulseScanResult && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--background-tertiary)] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[var(--muted-foreground)] uppercase tracking-wide">Pulse Score</p>
                  <p className={`text-2xl font-bold ${pulseScoreColor(pulseScanResult.score)}`}>
                    {pulseScanResult.score}
                    <span className="text-sm text-[var(--muted-foreground)] font-normal">/100</span>
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-[10px] text-[var(--muted-foreground)]">
                  <div>
                    <p className="font-semibold text-[var(--foreground)]">{pulseScanResult.breakdown.seoScore}</p>
                    <p>SEO</p>
                  </div>
                  <div>
                    <p className="font-semibold text-[var(--foreground)]">{pulseScanResult.breakdown.socialCoverage}</p>
                    <p>Social</p>
                  </div>
                  <div>
                    <p className="font-semibold text-[var(--foreground)]">{pulseScanResult.breakdown.brandCompleteness}</p>
                    <p>Brand</p>
                  </div>
                </div>
                <a
                  href={`/pulse-scan?scanId=${encodeURIComponent(pulseScanResult.id)}`}
                  className="block text-center text-xs text-[var(--primary)] underline hover:opacity-80"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View full report →
                </a>
              </div>
            )}
            <div className="space-y-2">
              <p className="text-xs text-[var(--muted-foreground)]">Have questions? Ask anything about Sabuji.</p>
              <div className="flex gap-2">
                <input
                  className={`flex-1 ${chatFieldClass} text-sm`}
                  placeholder="Ask a question…"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void sendChat()}
                />
                <button type="button" className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm" disabled={chatBusy} onClick={() => void sendChat()}>
                  Send
                </button>
              </div>
            </div>
          </div>
        )}
        {step === "done" && !pulseChatEnabled && (
          <p className="mt-2 pt-2 border-t border-[var(--border)] text-xs text-[var(--muted-foreground)]">
            Learn more at{" "}
            <a href={CANONICAL_SITE_ORIGIN} className="text-[var(--primary)] underline" target="_blank" rel="noopener noreferrer">
              {CANONICAL_SITE_ORIGIN.replace(/^https?:\/\//, "")}
            </a>
            .
          </p>
        )}
        {step === "done" && (
          <button
            type="button"
            onClick={closeChat}
            className="w-full mt-3 py-2.5 rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--foreground)] hover:bg-[var(--background-tertiary)]"
          >
            Close chat
          </button>
        )}
      </div>
    </div>
  );
}

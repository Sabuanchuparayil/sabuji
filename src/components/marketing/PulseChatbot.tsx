"use client";

import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SabujiLogo } from "@/components/ui/SabujiLogo";

const FALLBACK_AGENT_NAMES = ["Vinod", "Anjana", "Revathy", "Sarah", "Stephen"];

const INDUSTRIES = [
  "E-commerce",
  "SaaS",
  "Agency",
  "Healthcare",
  "Real Estate",
  "Restaurant / F&B",
  "Education",
  "Retail",
  "Fashion & Beauty",
  "Travel & Hospitality",
  "Finance & Fintech",
  "Media & Entertainment",
  "Automotive",
  "Non-profit",
  "Technology",
  "Other",
] as const;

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
  | "whatsapp"
  | "done";

/** Poll interval + max wait before we show a friendly timeout (WhatsApp webhook may be slow or misconfigured). */
const WHATSAPP_POLL_MS = 3000;
const WHATSAPP_TIMEOUT_MS = 2 * 60 * 1000;

const DISPOSABLE_BLOCK = new Set([
  "yopmail.com",
  "guerrillamail.com",
  "tempmail.com",
  "mailinator.com",
]);

function isDisposable(email: string): boolean {
  const at = email.lastIndexOf("@");
  if (at < 0) return false;
  return DISPOSABLE_BLOCK.has(email.slice(at + 1).toLowerCase());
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
      .catch(() => {});
  }, []);

  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [socialUrl, setSocialUrl] = useState("");
  const [skippedSite, setSkippedSite] = useState(false);
  const [industry, setIndustry] = useState("");
  const [country, setCountry] = useState("UAE");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [businessType, setBusinessType] = useState<"agency" | "business_owner" | "">("");
  const [confirmCode, setConfirmCode] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<{ role: "bot" | "user"; text: string }[]>([]);
  const [chatBusy, setChatBusy] = useState(false);
  /** True only after WhatsApp confirmation (server marks `phoneConfirmed`). Skip/timeout/email-only paths stay false. */
  const [pulseChatEnabled, setPulseChatEnabled] = useState(false);
  const confirmHandled = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const countryMeta = useMemo(() => COUNTRIES.find((c) => c.value === country) ?? COUNTRIES[0]!, [country]);

  const waNumber = process.env.NEXT_PUBLIC_SABUJI_WHATSAPP_NUMBER?.replace(/\D/g, "") ?? "";

  const openChat = useCallback(() => {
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
  }, [agentPool]);

  useEffect(() => {
    const h = () => openChat();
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
    if (skippedSite) return socialUrl.trim().length > 0;
    return websiteUrl.trim().length > 0;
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
    const n = rule[country] ?? 10;
    return digits.length === n;
  };

  const submitLead = async () => {
    if (!canContinueWebsite()) {
      setError("Add a website URL, or skip and add a social profile link.");
      return;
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
    try {
      const res = await fetch("/api/public/pulse-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          phone: countryMeta.code ? `${countryMeta.code}${phone.replace(/\D/g, "")}` : `+${phone.replace(/\D/g, "")}`,
          businessName: businessName.trim(),
          websiteUrl: skippedSite ? "" : websiteUrl.trim(),
          socialUrl: skippedSite ? socialUrl.trim() : "",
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
      const code = typeof data.confirmCode === "string" ? data.confirmCode : null;
      setConfirmCode(code);
      const emailVerifyHint =
        " We also sent a short email to confirm your address — please click the link there (check spam).";
      if (code && waNumber) {
        setPulseChatEnabled(false);
        pushBot(
          `${name.trim()}, to confirm your WhatsApp number, tap the button below — it opens WhatsApp with your confirmation code. Send that one message and you're all set!${emailVerifyHint}`
        );
      } else {
        setPulseChatEnabled(false);
        pushBot(
          `${name.trim()}, your request has been submitted!${emailVerifyHint} Our team will review your details and send you an access link at ${email.trim()} after approval. Thank you!`
        );
      }
      setStep(code && waNumber ? "whatsapp" : "done");
    } catch {
      setError("Network error. Please try again.");
      setStep("businessType");
    }
  };

  const skipWhatsappVerification = useCallback(() => {
    if (confirmHandled.current) return;
    confirmHandled.current = true;
    setPulseChatEnabled(false);
    setChatMessages((m) => [
      ...m,
      {
        role: "bot",
        text: `No problem — you can skip WhatsApp for now. Our team will still review your request and contact you at ${email.trim()} within 48 hours.\n\n— ${agentName}, Sabuji`,
      },
    ]);
    setStep("done");
  }, [email, agentName, name]);

  useEffect(() => {
    if (step !== "whatsapp" || !sessionId) return;
    const startedAt = Date.now();

    const tick = async () => {
      if (confirmHandled.current) return;

      if (Date.now() - startedAt >= WHATSAPP_TIMEOUT_MS) {
        confirmHandled.current = true;
        setPulseChatEnabled(false);
        setChatMessages((m) => [
          ...m,
          {
            role: "bot",
            text: `We haven't detected your WhatsApp confirmation yet (this can take a minute, or the message may not have reached us). No worries — our team will review your request and you'll hear from us at ${email.trim()} within 48 hours.\n\n— ${agentName}, Sabuji`,
          },
        ]);
        setStep("done");
        return;
      }

      try {
        const r = await fetch(`/api/public/pulse-leads/confirm-status?sessionId=${encodeURIComponent(sessionId)}`);
        if (!r.ok) return;
        const d = await r.json();
        if (d.confirmed) {
          confirmHandled.current = true;
          setPulseChatEnabled(true);
          setChatMessages((m) => [
            ...m,
            {
              role: "bot",
              text: `You're all set, ${name.trim()}! Our team will review your request. You'll receive an access link at ${email.trim()} within 48 hours. Thank you for choosing Sabuji — we're excited to help ${businessName.trim()} grow!\n\n— ${agentName}, Sabuji`,
            },
          ]);
          setStep("done");
        }
      } catch {
        /* network error — retry on next interval */
      }
    };

    const id = setInterval(() => void tick(), WHATSAPP_POLL_MS);
    void tick();
    return () => clearInterval(id);
  }, [step, sessionId, name, email, businessName, agentName]);

  const sendChat = async () => {
    const t = chatInput.trim();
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
          .float-cta{position:fixed;bottom:28px;right:28px;z-index:990;display:flex;align-items:center;gap:12px;padding:13px 20px 13px 14px;background:var(--background-card);border:1px solid rgba(55,189,248,0.3);border-radius:100px;cursor:pointer;text-decoration:none;box-shadow:0 8px 32px rgba(18,64,171,0.25);transition:all .25s cubic-bezier(.34,1.56,.64,1);opacity:0;transform:translateY(20px);animation:fcta-enter .5s cubic-bezier(.34,1.56,.64,1) 2s forwards}
          .float-cta:hover{transform:scale(1.04) translateY(-2px);box-shadow:0 12px 40px rgba(18,64,171,0.35)}
          @keyframes fcta-enter{to{opacity:1;transform:translateY(0)}}
          .fcta-ring{position:absolute;inset:-6px;border-radius:100px;border:1.5px solid rgba(55,189,248,0.25);animation:ring-pulse 2.5s ease-in-out infinite}
          .fcta-ring-2{animation-delay:1.25s}
          @keyframes ring-pulse{0%,100%{opacity:0;transform:scale(1)}40%{opacity:1}70%{opacity:0;transform:scale(1.08)}}
        `}</style>
        <button type="button" onClick={openChat} className="float-cta">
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
      className="fixed bottom-6 right-6 z-[991] flex flex-col w-[min(100vw-2rem,420px)] h-[min(100vh-2rem,560px)] rounded-2xl border shadow-2xl overflow-hidden"
      style={{ background: "var(--background-card)", borderColor: "var(--border)" }}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--border)" }}>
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
          onClick={() => {
            setOpen(false);
            setStep("closed");
            setChatMessages([]);
            confirmHandled.current = false;
            setPulseChatEnabled(false);
          }}
          className="text-[var(--muted-foreground)] hover:text-[var(--foreground)] text-lg px-2"
        >
          ×
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2 text-sm min-h-0">
        {chatMessages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[90%] rounded-xl px-3 py-2 whitespace-pre-wrap ${m.role === "user" ? "bg-indigo-600 text-white" : "bg-slate-800 text-slate-100"}`}
            >
              {m.text}
            </div>
          </div>
        ))}

        {step === "name" && (
          <div className="flex gap-2 mt-2">
            <input
              className="flex-1 rounded-lg border px-3 py-2 bg-white/5 text-[var(--foreground)]"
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
              className="flex-1 rounded-lg border px-3 py-2 bg-white/5"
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
              className="w-full rounded-lg border px-3 py-2 bg-white/5"
              placeholder="https://..."
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              disabled={skippedSite}
            />
            {!skippedSite && (
              <button
                type="button"
                className="text-xs text-sky-400 underline"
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
                className="w-full rounded-lg border px-3 py-2 bg-white/5"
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
                  setError("Add a website URL, or skip and add a social profile link.");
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
            <select className="w-full rounded-lg border px-3 py-2 bg-white/5" value={industry} onChange={(e) => setIndustry(e.target.value)}>
              <option value="">Industry</option>
              {INDUSTRIES.map((i) => (
                <option key={i} value={i}>
                  {i}
                </option>
              ))}
            </select>
            <select className="w-full rounded-lg border px-3 py-2 bg-white/5" value={country} onChange={(e) => setCountry(e.target.value)}>
              {COUNTRIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="w-full py-2 rounded-lg bg-indigo-600 text-white text-sm"
              disabled={!industry}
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
              className="flex-1 rounded-lg border px-3 py-2 bg-white/5"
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
              <span className="text-xs text-slate-400 w-14">{countryMeta.code || "+"}</span>
              <input
                className="flex-1 rounded-lg border px-3 py-2 bg-white/5"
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
              className={`w-full py-2.5 rounded-lg text-sm font-medium border transition-all ${businessType === "agency" ? "bg-indigo-600 text-white border-indigo-600" : "bg-white/5 text-slate-300 border-slate-600 hover:border-indigo-400"}`}
              onClick={() => setBusinessType("agency")}
            >
              SMM Agency
            </button>
            <button
              type="button"
              className={`w-full py-2.5 rounded-lg text-sm font-medium border transition-all ${businessType === "business_owner" ? "bg-indigo-600 text-white border-indigo-600" : "bg-white/5 text-slate-300 border-slate-600 hover:border-indigo-400"}`}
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
              Submit &amp; confirm on WhatsApp
            </button>
          </div>
        )}

        {step === "submitting" && <p className="text-xs text-slate-400">Saving…</p>}

        {step === "whatsapp" && confirmCode && waNumber && (
          <div className="space-y-2 mt-2">
            <a
              href={`https://wa.me/${waNumber}?text=${encodeURIComponent(confirmCode)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center py-3 rounded-xl bg-emerald-600 text-white font-medium"
            >
              Confirm on WhatsApp
            </a>
            <p className="text-xs text-slate-400 text-center animate-pulse">
              Waiting for confirmation… we&apos;ll detect your message automatically.
            </p>
            <button
              type="button"
              onClick={() => skipWhatsappVerification()}
              className="w-full text-center text-xs text-slate-400 underline hover:text-slate-300"
            >
              Skip for now — contact me by email only
            </button>
          </div>
        )}
        {step === "whatsapp" && confirmCode && !waNumber && (
          <p className="text-xs text-amber-400">WhatsApp number is not configured. Please contact support.</p>
        )}

        {step === "done" && pulseChatEnabled && (
          <div className="mt-2 space-y-2 border-t border-slate-700 pt-2">
            <p className="text-xs text-slate-400">Ask anything about Sabuji (after confirmation).</p>
            <div className="flex gap-2">
              <input
                className="flex-1 rounded-lg border px-3 py-2 bg-white/5 text-sm"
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
        )}
        {step === "done" && !pulseChatEnabled && (
          <p className="mt-2 pt-2 border-t border-slate-700 text-xs text-slate-400">
            Learn more at{" "}
            <a href={CANONICAL_SITE_ORIGIN} className="text-sky-400 underline" target="_blank" rel="noopener noreferrer">
              {CANONICAL_SITE_ORIGIN.replace(/^https?:\/\//, "")}
            </a>
            .
          </p>
        )}
      </div>
    </div>
  );
}

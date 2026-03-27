"use client";

import Link from "next/link";
import { SabujiLogo } from "@/components/ui/SabujiLogo";

export function FloatingPulseCTA() {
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
      <Link href="/auth/signup" className="float-cta">
        <div className="fcta-ring" />
        <div className="fcta-ring fcta-ring-2" />
        <SabujiLogo size={32} id="fcta" />
        <div className="flex flex-col gap-px">
          <span
            style={{
              fontSize: "13px",
              fontWeight: 600,
              color: "var(--foreground)",
              whiteSpace: "nowrap",
            }}
          >
            Free Pulse Check
          </span>
          <span
            style={{
              fontSize: "10px",
              color: "var(--subtle-foreground)",
              letterSpacing: "0.04em",
            }}
          >
            30 seconds · no card
          </span>
        </div>
        <span style={{ fontSize: "14px", color: "#38BDF8", fontWeight: 600 }}>
          →
        </span>
      </Link>
    </>
  );
}

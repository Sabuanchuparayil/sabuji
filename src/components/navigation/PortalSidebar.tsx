"use client";

import { Sidebar } from "./Sidebar";
import { PortalTourTrigger } from "@/components/tours/PortalTourTrigger";

interface Props {
  brandLabel?: string;
  brandLogo?: string | null;
  /** Subtitle under the partner name (e.g. “Brand: Acme Corp”) */
  brandSub?: string;
  /** Optional white-label domain hint from agency settings (shown next to subtitle) */
  partnerDomainHint?: string | null;
  signOutAction?: () => Promise<void>;
  signOutHref?: string;
}

export function PortalSidebar({
  brandLabel = "Platform",
  brandLogo = null,
  brandSub = "Brand Portal",
  partnerDomainHint,
  signOutAction,
  signOutHref,
}: Props) {
  const groups = [{ label: 'Portal', items: [{ href: "/portal", label: "Dashboard", icon: "\uD83D\uDCCA" }] }];
  const subLine = (() => {
    const base = brandSub;
    if (partnerDomainHint?.trim()) {
      return `${base} · ${partnerDomainHint.trim()}`;
    }
    return base;
  })();

  return (
    <Sidebar
      groups={groups}
      brandHref="/portal"
      brandLabel={brandLabel}
      brandLogo={brandLogo}
      brandSub={subLine}
      bottomSlot={
        <>
          <PortalTourTrigger />
          {signOutHref ? (
            <a
              href={signOutHref}
              className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all"
            >
              <span className="text-base w-5 text-center">&#x1F6AA;</span>
              <span>Sign out</span>
            </a>
          ) : signOutAction ? (
            <form action={signOutAction}>
              <button
                type="submit"
                className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all"
              >
                <span className="text-base w-5 text-center">&#x1F6AA;</span>
                <span>Sign out</span>
              </button>
            </form>
          ) : null}
        </>
      }
    />
  );
}

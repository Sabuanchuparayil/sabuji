"use client";

import type { CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PortalSidebar } from "@/components/navigation/PortalSidebar";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import type { ServerBranding } from "@/lib/server-branding";

export type PortalBrandingPayload = {
  partnerLabel: string;
  logoUrl: string | null;
  primaryColor: string | null;
  portalDomain: string | null;
  clientBusinessName: string;
  agencyId: string;
};

function extractPortalClientId(pathname: string | null): string | null {
  if (!pathname) return null;
  const parts = pathname.split("/").filter(Boolean);
  if (parts[0] !== "portal") return null;
  const id = parts[1];
  if (!id || id === "login") return null;
  return id;
}

/**
 * Applies partner/agency white-label in the portal shell when viewing `/portal/[clientId]/*`,
 * while keeping platform branding on `/portal` (brand picker) and `/portal/login`.
 */
export function PortalShell({
  platformBranding,
  children,
  signOutHref,
  signOutAction,
}: {
  platformBranding: ServerBranding;
  children: React.ReactNode;
  signOutHref?: string;
  signOutAction?: () => Promise<void>;
}) {
  const pathname = usePathname();
  const apiFetch = useDashboardFetch();
  const clientId = extractPortalClientId(pathname);
  const [partner, setPartner] = useState<PortalBrandingPayload | null>(null);

  useEffect(() => {
    if (!clientId) {
      setPartner(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await apiFetch(`/api/portal/clients/${clientId}/overview`);
        if (!res.ok) {
          if (!cancelled) setPartner(null);
          return;
        }
        const data = (await res.json()) as { portalBranding?: PortalBrandingPayload };
        if (!cancelled && data.portalBranding) {
          setPartner(data.portalBranding);
        }
      } catch {
        if (!cancelled) setPartner(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clientId, apiFetch]);

  const resolved = useMemo(() => {
    if (partner) {
      return {
        name: partner.partnerLabel,
        logo: partner.logoUrl,
        primaryColor: partner.primaryColor,
        clientBusinessName: partner.clientBusinessName,
        portalDomain: partner.portalDomain,
      };
    }
    return {
      name: platformBranding.name,
      logo: platformBranding.logoUrl,
      primaryColor: platformBranding.primaryColor,
      clientBusinessName: null as string | null,
      portalDomain: null as string | null,
    };
  }, [partner, platformBranding]);

  if (pathname === "/portal/login") {
    return <>{children}</>;
  }

  const shellStyle: CSSProperties & { "--portal-primary"?: string } = {};
  if (resolved.primaryColor?.trim()) {
    shellStyle["--portal-primary"] = resolved.primaryColor.trim();
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50" style={shellStyle}>
      <div className="flex flex-1 overflow-hidden">
        <PortalSidebar
          brandLabel={resolved.name}
          brandLogo={resolved.logo}
          brandSub={resolved.clientBusinessName ? `Brand: ${resolved.clientBusinessName}` : "Brand Portal"}
          partnerDomainHint={resolved.portalDomain}
          signOutHref={signOutHref}
          signOutAction={signOutAction}
        />
        <main className="flex-1 overflow-auto mt-14 md:mt-0">{children}</main>
      </div>
    </div>
  );
}

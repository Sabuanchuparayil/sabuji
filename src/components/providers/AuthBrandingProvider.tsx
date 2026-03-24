"use client";

import { createContext, useContext } from "react";
import type { ServerBranding } from "@/lib/server-branding";

const defaultBranding: ServerBranding = {
  name: "Platform",
  logoUrl: null,
  faviconUrl: null,
  primaryColor: null,
  tagline: null,
  appUrl: null,
};

const Ctx = createContext<ServerBranding>(defaultBranding);

export function AuthBrandingProvider({
  value,
  children,
}: {
  value: ServerBranding;
  children: React.ReactNode;
}) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuthBranding(): ServerBranding {
  return useContext(Ctx);
}

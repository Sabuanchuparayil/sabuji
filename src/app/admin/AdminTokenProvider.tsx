"use client";

import { createContext, useContext } from "react";

const Ctx = createContext<string>("");

export function AdminTokenProvider({
  token,
  children,
}: {
  token: string;
  children: React.ReactNode;
}) {
  return <Ctx.Provider value={token}>{children}</Ctx.Provider>;
}

export function useAdminToken() {
  return useContext(Ctx);
}

"use client";

import type { ReactNode } from "react";
import { CommandPaletteProvider } from "@/hooks/use-command-palette";
import { AdminShortcuts } from "./AdminShortcuts";

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <CommandPaletteProvider>
      {children}
      <AdminShortcuts />
    </CommandPaletteProvider>
  );
}

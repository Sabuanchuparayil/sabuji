"use client";

import { useState, type ReactNode } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { makeQueryClient } from "@/lib/query-client";
import { CommandPaletteProvider } from "@/hooks/use-command-palette";
import { AdminShortcuts } from "./AdminShortcuts";

export function AdminShell({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => makeQueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <CommandPaletteProvider>
        {children}
        <AdminShortcuts />
      </CommandPaletteProvider>
    </QueryClientProvider>
  );
}

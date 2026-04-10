"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useKeyboardShortcuts, type Shortcut } from "@/hooks/use-keyboard-shortcuts";
import { ShortcutsHelp } from "@/components/ui/ShortcutsHelp";

export function DashboardShortcuts() {
  const router = useRouter();
  const [helpOpen, setHelpOpen] = useState(false);

  const shortcuts = useMemo<Shortcut[]>(
    () => [
      { keys: "gd", description: "Go to dashboard", action: () => router.push("/dashboard") },
      { keys: "gb", description: "Go to brands", action: () => router.push("/dashboard/clients") },
      { keys: "gs", description: "Go to settings", action: () => router.push("/dashboard/settings") },
      { keys: "nb", description: "New brand", action: () => router.push("/dashboard/clients/new") },
      { keys: "?", description: "Shortcuts help", action: () => setHelpOpen(true) },
    ],
    [router],
  );

  useKeyboardShortcuts(shortcuts);

  return <ShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} />;
}

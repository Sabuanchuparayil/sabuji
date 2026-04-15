"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useKeyboardShortcuts, type Shortcut } from "@/hooks/use-keyboard-shortcuts";
import { ShortcutsHelp } from "@/components/ui/ShortcutsHelp";

export function DashboardShortcuts() {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const [helpOpen, setHelpOpen] = useState(false);

  const shortcuts = useMemo<Shortcut[]>(
    () => [
      { keys: "gd", description: "Go to dashboard", action: () => routerRef.current.push("/dashboard") },
      { keys: "gb", description: "Go to brands", action: () => routerRef.current.push("/dashboard/clients") },
      { keys: "gs", description: "Go to settings", action: () => routerRef.current.push("/dashboard/settings") },
      { keys: "nb", description: "New brand", action: () => routerRef.current.push("/dashboard/clients/new") },
      { keys: "?", description: "Shortcuts help", action: () => setHelpOpen(true) },
    ],
    [],
  );

  useKeyboardShortcuts(shortcuts);

  return <ShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} />;
}

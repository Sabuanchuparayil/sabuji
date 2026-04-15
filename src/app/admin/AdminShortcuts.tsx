"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useKeyboardShortcuts, type Shortcut } from "@/hooks/use-keyboard-shortcuts";
import { Dialog } from "@/components/ui/Dialog";

export function AdminShortcuts() {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const [helpOpen, setHelpOpen] = useState(false);

  const shortcuts = useMemo<Shortcut[]>(
    () => [
      { keys: "ga", description: "Partners (admin home)", action: () => routerRef.current.push("/admin") },
      { keys: "gd", description: "Partner Pulse dashboard", action: () => routerRef.current.push("/dashboard") },
      { keys: "gk", description: "API & platform settings", action: () => routerRef.current.push("/admin/api-settings") },
      { keys: "gw", description: "Webhooks", action: () => routerRef.current.push("/admin/webhooks") },
      { keys: "gr", description: "Roles & permissions", action: () => routerRef.current.push("/admin/roles") },
      { keys: "?", description: "Shortcuts help", action: () => setHelpOpen(true) },
    ],
    [],
  );

  useKeyboardShortcuts(shortcuts);

  return (
    <Dialog open={helpOpen} onClose={() => setHelpOpen(false)} title="Keyboard shortcuts">
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {shortcuts.map((s) => (
          <li key={s.keys} className="flex items-center justify-between py-2.5 gap-3">
            <span className="text-sm text-slate-700 dark:text-slate-300">{s.description}</span>
            <kbd className="rounded border border-slate-200 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-600 dark:text-slate-300 shrink-0">
              {s.keys}
            </kbd>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

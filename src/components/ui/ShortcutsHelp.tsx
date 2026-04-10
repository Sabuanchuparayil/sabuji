"use client";

import { Dialog } from "@/components/ui/Dialog";

const SHORTCUTS = [
  { keys: "⌘ K", description: "Open command palette" },
  { keys: "g d", description: "Go to dashboard" },
  { keys: "g b", description: "Go to brands" },
  { keys: "g s", description: "Go to settings" },
  { keys: "n b", description: "Create new brand" },
  { keys: "?", description: "Show this help" },
];

export function ShortcutsHelp({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Keyboard shortcuts">
      <ul className="divide-y divide-slate-100">
        {SHORTCUTS.map((s) => (
          <li
            key={s.keys}
            className="flex items-center justify-between py-2.5"
          >
            <span className="text-sm text-slate-700">{s.description}</span>
            <kbd className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-600">
              {s.keys}
            </kbd>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

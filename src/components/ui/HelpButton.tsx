"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { notify } from "@/lib/notify";
import { runAgencyTour } from "@/lib/tours/runAgencyTour";

const HELP_LINKS: { label: string; href: string }[] = [
  { label: "Support & tickets", href: "/dashboard/support" },
  { label: "Settings", href: "/dashboard/settings" },
  { label: "Credits & plans", href: "/dashboard/usage" },
];

export function HelpButton() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "/") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  return (
    <div ref={ref} className="fixed bottom-6 right-6 z-50">
      {open && (
        <div className="absolute bottom-14 right-0 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden mb-2">
          <div className="px-4 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-900">Help & resources</p>
            <p className="text-xs text-slate-400 mt-0.5">⌘/ or Ctrl+/ to toggle</p>
          </div>
          <div className="py-1">
            {HELP_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
              >
                {item.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => {
                runAgencyTour();
                setOpen(false);
              }}
              className="block w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Start tour
            </button>
            <button
              type="button"
              onClick={() => {
                notify.message("Keyboard shortcuts", {
                  description: "⌘/ or Ctrl+/ — Open help\nFocus sidebar — Tab navigation",
                });
                setOpen(false);
              }}
              className="block w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Keyboard shortcuts
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-12 h-12 bg-indigo-600 hover:bg-indigo-700 text-white rounded-full shadow-lg flex items-center justify-center transition-all hover:scale-105"
        aria-label="Help"
      >
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </button>
    </div>
  );
}

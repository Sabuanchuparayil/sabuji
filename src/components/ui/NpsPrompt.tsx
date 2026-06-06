"use client";

import { useState, useEffect } from "react";

export function NpsPrompt({ embedded = false }: { embedded?: boolean }) {
  const [show, setShow] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    try {
      const lastShown = localStorage.getItem("sabuji_nps_last");
      const pulseCount = parseInt(localStorage.getItem("sabuji_pulse_count") ?? "0", 10);
      if (pulseCount < 3) return;
      const monthAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
      const lastTs = lastShown ? parseInt(lastShown, 10) : 0;
      if (!lastShown || !Number.isFinite(lastTs) || lastTs < monthAgo) {
        setShow(true);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const dismiss = () => {
    setShow(false);
    try {
      localStorage.setItem("sabuji_nps_last", Date.now().toString());
    } catch {
      /* ignore */
    }
  };

  if (!show || submitted) return null;

  return (
    <div className={embedded ? "relative w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-5" : "fixed bottom-24 right-6 sm:bottom-28 z-40 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-5"}>
      <button
        type="button"
        onClick={dismiss}
        className="absolute top-3 right-3 text-slate-400 hover:text-slate-600"
        aria-label="Dismiss"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
      <p className="text-sm font-semibold text-slate-900 mb-2 pr-6">How&apos;s Sabuji working for you?</p>
      <div className="flex flex-wrap gap-1 mb-3">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => {
              setSubmitted(true);
              dismiss();
            }}
            className="w-7 h-7 text-xs font-medium rounded bg-slate-100 hover:bg-indigo-100 hover:text-indigo-700 transition-colors"
          >
            {n}
          </button>
        ))}
      </div>
      <div className="flex justify-between text-[10px] text-slate-400">
        <span>Not likely</span>
        <span>Very likely</span>
      </div>
    </div>
  );
}

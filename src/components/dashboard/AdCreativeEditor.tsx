"use client";

import { useState } from "react";
import { notify } from "@/lib/notify";
import { messageFromApi } from "@/lib/errors";

type ApiFetch = (url: string, init?: RequestInit) => Promise<Response>;

export function AdCreativeEditor({
  adSetId,
  apiFetch,
  onSaved,
}: {
  adSetId: string;
  apiFetch: ApiFetch;
  onSaved: () => void;
}) {
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const [cta, setCta] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const res = await apiFetch("/api/social/ads/creatives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adSetId, headline, body, cta, destinationUrl }),
      });
      if (res.ok) {
        notify.success("Ad created");
        setHeadline("");
        setBody("");
        setCta("");
        setDestinationUrl("");
        onSaved();
      } else {
        const err = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 space-y-2">
      <p className="text-xs font-semibold text-slate-700">New ad creative</p>
      <input
        value={headline}
        onChange={(e) => setHeadline(e.target.value)}
        placeholder="Headline"
        className="w-full text-sm border border-slate-300 rounded px-2 py-1.5"
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Body"
        rows={2}
        className="w-full text-sm border border-slate-300 rounded px-2 py-1.5"
      />
      <div className="flex flex-wrap gap-2">
        <input
          value={cta}
          onChange={(e) => setCta(e.target.value)}
          placeholder="CTA"
          className="flex-1 min-w-[100px] text-sm border border-slate-300 rounded px-2 py-1.5"
        />
        <input
          value={destinationUrl}
          onChange={(e) => setDestinationUrl(e.target.value)}
          placeholder="Destination URL"
          className="flex-[2] min-w-[160px] text-sm border border-slate-300 rounded px-2 py-1.5"
        />
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={submit}
        className="text-xs px-3 py-1.5 bg-indigo-600 text-white rounded-lg disabled:opacity-50"
      >
        Add ad
      </button>
    </div>
  );
}

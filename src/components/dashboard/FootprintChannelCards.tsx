'use client';

import type { PulseFootprintChannel } from '@/types/client-detail';

export function FootprintChannelCards({
  channels,
  accentClass,
}: {
  channels: PulseFootprintChannel[];
  accentClass: string;
}) {
  if (channels.length === 0) return null;
  return (
    <div className="space-y-3">
      {channels.map((ch) => {
        const isError = ch.status === 'error';
        const isNotConfigured = ch.status === 'not_configured';
        const cardClass = isError
          ? 'p-4 rounded-2xl border shadow-sm bg-rose-50/60 border-rose-200'
          : isNotConfigured
            ? 'p-4 rounded-2xl border shadow-sm bg-amber-50/60 border-amber-200'
            : `p-4 rounded-2xl border shadow-sm ${accentClass}`;
        return (
        <div key={ch.id} className={cardClass}>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {ch.providerLabel && (
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 bg-white/80 px-1.5 py-0.5 rounded border border-slate-200/80">
                {ch.providerLabel}
              </span>
            )}
            <p className="text-sm font-medium text-slate-900">{ch.label}</p>
            {isError && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700">Issue detected</span>
            )}
            {isNotConfigured && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700">Not configured</span>
            )}
          </div>
          {ch.status === 'ok' && ch.count != null ? (
            <p className="text-xs text-slate-600">
              ~{ch.count.toLocaleString()} results (estimate)
              {ch.note ? ` — ${ch.note}` : ''}
            </p>
          ) : (
            <p className={`text-xs ${isError ? 'text-rose-700' : isNotConfigured ? 'text-amber-700' : 'text-slate-600'}`}>
              {ch.note || ch.status.replace(/_/g, ' ')}
            </p>
          )}
          {ch.topLinks && ch.topLinks.length > 0 && (
            <ul className="mt-2 space-y-1 text-xs">
              {ch.topLinks.map((l, i) => (
                <li key={i}>
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline break-all">
                    {(l.title || l.url).slice(0, 90)}
                    {(l.title || l.url).length > 90 ? '…' : ''}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
        );
      })}
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';

const LOW_CREDIT_THRESHOLD = 10;

export function LowCreditBanner() {
  const apiFetch = useDashboardFetch();
  const [credits, setCredits] = useState<number | null>(null);
  const [creditExempt, setCreditExempt] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    apiFetch('/api/agency/me')
      .then((r) => {
        if (!r.ok) {
          setCredits(null);
          setCreditExempt(false);
          return null;
        }
        return r.json();
      })
      .then((data) => {
        if (!data) return;
        if (data?.agency) {
          setCredits(data.agency.credits ?? 0);
          setCreditExempt(data.agency.creditExempt === true);
        } else {
          setCreditExempt(true); // no agency = platform admin, no banner
        }
      })
      .catch(() => {
        setCredits(null);
        setCreditExempt(false);
      });
  }, [apiFetch]);

  if (creditExempt || credits === null || credits >= LOW_CREDIT_THRESHOLD || dismissed) {
    return null;
  }

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center justify-between gap-4">
      <p className="text-sm text-amber-800">
        Low credits ({credits} left). Top up in <Link href="/dashboard/usage" className="font-medium underline hover:no-underline">Credits &amp; Plans</Link> or contact your admin.
      </p>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="text-amber-700 hover:text-amber-900 text-sm shrink-0"
        aria-label="Dismiss"
      >
        Dismiss
      </button>
    </div>
  );
}

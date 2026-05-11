'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAgencyMe } from '@/hooks/useAgencyMe';

const LOW_CREDIT_THRESHOLD = 10;

export function LowCreditBanner() {
  const { data, loading } = useAgencyMe();
  const [dismissed, setDismissed] = useState(false);

  if (loading || dismissed) return null;

  const agency = data?.agency;
  if (!agency) return null;
  if (agency.creditExempt === true) return null;

  const credits: number = agency.credits ?? 0;
  /** Zero credits handled by AiHealthBanner (severe state). */
  if (credits <= 0) return null;
  if (credits >= LOW_CREDIT_THRESHOLD) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center justify-between gap-4">
      <p className="text-sm text-amber-800">
        Low credits ({credits} left).{' '}
        <Link href="/dashboard/usage" className="font-medium underline hover:no-underline">
          Top up with a credit pack
        </Link>{' '}
        or{' '}
        <Link href="/dashboard/usage" className="font-medium underline hover:no-underline">
          upgrade your plan
        </Link>.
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

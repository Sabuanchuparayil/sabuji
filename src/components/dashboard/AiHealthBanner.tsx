'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAgencyMe } from '@/hooks/useAgencyMe';
import { notify } from '@/lib/notify';

type HealthPayload = {
  degraded?: boolean;
  message?: string;
};

/** Credit exhaustion + lightweight platform AI readiness (agency-scoped proxy). */
export function AiHealthBanner() {
  const { data, loading } = useAgencyMe();
  const [plat, setPlat] = useState<HealthPayload | null>(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/platform/health-clients-lite', { cache: 'no-store' })
      .then(async (r) => (r.ok ? r.json().catch(() => ({})) : {}))
      .then((j: HealthPayload) => {
        if (alive && j?.degraded) setPlat(j);
      })
      .catch(() => {
        notify.error('Could not check AI service status');
      });
    return () => {
      alive = false;
    };
  }, []);

  if (loading) return null;
  const agency = data?.agency;
  const creditStopped = !!(agency && agency.creditExempt !== true && typeof agency.credits === 'number' && agency.credits <= 0);
  const showCredits = creditStopped && agency;
  const showPlat = plat?.degraded === true && !creditStopped;

  if (!showCredits && !showPlat) return null;

  return (
    <>
      {showCredits ? (
        <div role="alert" className="bg-rose-50 dark:bg-rose-950/30 border-b border-rose-200 dark:border-rose-900 px-4 py-2.5 flex flex-wrap gap-2 justify-between items-center">
          <p className="text-sm text-rose-900 dark:text-rose-100">
            AI generation is paused — this workspace has <strong>no credits</strong> left.{' '}
            <Link href="/dashboard/usage" className="font-semibold underline underline-offset-2 hover:no-underline">
              Add credits or upgrade
            </Link>
            .
          </p>
        </div>
      ) : null}
      {showPlat ? (
        <div role="status" className="bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900 px-4 py-2.5">
          <p className="text-sm text-amber-900 dark:text-amber-100">
            {plat?.message ?? 'AI services may be degraded. If generation fails, try again shortly or contact support.'}
          </p>
        </div>
      ) : null}
    </>
  );
}

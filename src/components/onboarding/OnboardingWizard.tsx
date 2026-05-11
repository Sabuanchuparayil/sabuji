'use client';

/** Shared onboarding / discovery primitives (plan: unify new brand, invite, discovery). */

export type OnboardingMode = 'full' | 'invite' | 'discovery';

/** Compact step dots + label for onboarding-style flows */
export function OnboardingProgress({
  labels,
  activeIndex,
  mode,
}: {
  labels: readonly string[];
  activeIndex: number;
  mode?: OnboardingMode;
}) {
  const safeIdx = Math.max(0, Math.min(labels.length - 1, activeIndex));
  return (
    <div className="w-full mb-6" data-onboarding-progress={mode ?? 'unknown'}>
      <div className="flex gap-2 justify-center mb-2">
        {labels.map((label, i) => (
          <span
            key={i}
            className={`h-2 flex-1 max-w-[72px] rounded-full transition-colors ${
              i <= safeIdx ? 'bg-[var(--brand-primary,#6366f1)]' : 'bg-slate-200 dark:bg-slate-700'
            }`}
          />
        ))}
      </div>
      <p className="text-center text-xs text-[var(--text-secondary)]">{labels[safeIdx]}</p>
    </div>
  );
}

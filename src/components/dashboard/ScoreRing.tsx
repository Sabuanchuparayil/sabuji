'use client';

export function ScoreRing({ score, size = 80 }: { score: number; size?: number }) {
  const strokeW = size >= 100 ? 7 : 5;
  const r = (size - strokeW * 2 - 4) / 2;
  const circ = 2 * Math.PI * r;
  const filled = (score / 100) * circ;

  let gradFrom = '#f43f5e';
  let gradTo = '#fb923c';
  let label = 'Critical';
  let glowColor = 'rgba(244,63,94,0.25)';
  if (score >= 90) {
    gradFrom = '#10b981'; gradTo = '#14b8a6'; label = 'Excellent'; glowColor = 'rgba(16,185,129,0.25)';
  } else if (score >= 70) {
    gradFrom = '#6366f1'; gradTo = '#8b5cf6'; label = 'Strong'; glowColor = 'rgba(99,102,241,0.30)';
  } else if (score >= 50) {
    gradFrom = '#f59e0b'; gradTo = '#f97316'; label = 'Needs work'; glowColor = 'rgba(245,158,11,0.25)';
  }

  const gradId = `sr-g-${size}`;
  const showLabel = size >= 100;

  return (
    <div
      className="relative group"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Presence score: ${score} out of 100`}
    >
      <svg className="-rotate-90" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={gradFrom} />
            <stop offset="100%" stopColor={gradTo} />
          </linearGradient>
          <filter id={`sr-glow-${size}`}>
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f1f5f9" strokeWidth={strokeW} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeW}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circ}`}
          filter={`url(#sr-glow-${size})`}
          style={{ transition: 'stroke-dasharray 0.8s ease' }}
        />
      </svg>
      <div
        className="absolute inset-0 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"
        style={{ boxShadow: `0 0 ${size / 4}px ${glowColor}` }}
      />
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
        <span className="font-bold tabular-nums" style={{ fontSize: size >= 100 ? 28 : 16, color: gradFrom }}>{score}</span>
        {showLabel && <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-0.5">{label}</span>}
      </div>
    </div>
  );
}

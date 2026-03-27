"use client";

import { useEffect, useRef, useState } from "react";

interface PulseScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/**
 * Animated SVG circular score ring with gradient fill.
 * Respects prefers-reduced-motion.
 */
export function PulseScoreRing({ score, size = 160, strokeWidth = 8, className = "" }: PulseScoreRingProps) {
  const ref = useRef<SVGSVGElement>(null);
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress / 100);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setProgress(score);
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.3 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [score]);

  useEffect(() => {
    if (!visible) return;

    let frame: number;
    const start = performance.now();
    const duration = 1800;

    function tick(now: number) {
      const elapsed = now - start;
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setProgress(eased * score);
      if (t < 1) frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [visible, score]);

  const center = size / 2;

  return (
    <svg ref={ref} width={size} height={size} className={className} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Presence score: ${score} out of 100`}>
      <defs>
        <linearGradient id="score-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#8b5cf6" />
        </linearGradient>
      </defs>
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        className="text-slate-200/60"
      />
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke="url(#score-gradient)"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={dashOffset}
        transform={`rotate(-90 ${center} ${center})`}
        className="transition-none"
      />
      <text
        x={center}
        y={center - 6}
        textAnchor="middle"
        dominantBaseline="central"
        className="text-3xl font-bold fill-slate-900"
        style={{ fontFamily: "var(--font-heading)" }}
      >
        {Math.round(progress)}
      </text>
      <text
        x={center}
        y={center + 20}
        textAnchor="middle"
        dominantBaseline="central"
        className="text-xs font-semibold fill-indigo-600 uppercase tracking-wider"
      >
        Presence Score
      </text>
    </svg>
  );
}

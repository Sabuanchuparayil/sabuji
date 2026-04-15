'use client';

import { useEffect, useState } from 'react';

interface PulseProgressModalProps {
  isOpen: boolean;
  stage: 'idle' | 'crawling' | 'social' | 'analysis' | 'scoring' | 'complete';
}

const STAGE_INFO = {
  idle: { label: 'Preparing', description: 'Initializing Pulse scan...' },
  crawling: { label: 'Website Crawl', description: 'Analyzing your website content, metadata, and SEO signals...' },
  social: { label: 'Social Profiles', description: 'Scanning social media handles and follower counts...' },
  analysis: { label: 'Content Analysis', description: 'Extracting assets, analyzing brand messaging and tone...' },
  scoring: { label: 'Computing Score', description: 'Calculating your digital presence score...' },
  complete: { label: 'Complete', description: 'Scan finished!' },
};

const STAGE_ORDER = ['crawling', 'social', 'analysis', 'scoring'] as const;

export function PulseProgressModal({ isOpen, stage }: PulseProgressModalProps) {
  const [displayStage, setDisplayStage] = useState<typeof stage>(stage);
  const [animationFrame, setAnimationFrame] = useState(0);

  useEffect(() => {
    setDisplayStage(stage);
  }, [stage]);

  useEffect(() => {
    if (!isOpen || displayStage === 'complete') return;
    const interval = setInterval(() => {
      setAnimationFrame((prev) => (prev + 1) % 4);
    }, 600);
    return () => clearInterval(interval);
  }, [isOpen, displayStage]);

  if (!isOpen) return null;

  const currentStageIndex = STAGE_ORDER.indexOf(displayStage as any);
  const progress = displayStage === 'complete' ? 100 : Math.min(25 + currentStageIndex * 20, 95);
  const info = STAGE_INFO[displayStage as keyof typeof STAGE_INFO];

  const dots = Array.from({ length: 3 }, (_, i) => i < animationFrame);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden">
        {/* Progress bar at top */}
        <div className="h-1 bg-slate-200 dark:bg-slate-700">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 transition-all duration-700"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="p-8 text-center">
          {/* Animated icon */}
          <div className="mb-6 flex justify-center">
            <div className="relative w-16 h-16">
              {displayStage === 'complete' ? (
                // Success checkmark
                <div className="absolute inset-0 flex items-center justify-center">
                  <svg className="w-16 h-16 text-emerald-500 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              ) : (
                // Animated scanner/radar icon
                <svg className="absolute inset-0 w-16 h-16 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <circle cx="12" cy="12" r="1" fill="currentColor" />
                  <circle
                    cx="12"
                    cy="12"
                    r="5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    opacity={displayStage !== 'idle' ? 0.6 : 0.3}
                    className="animate-pulse"
                  />
                  <circle
                    cx="12"
                    cy="12"
                    r="9"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1"
                    opacity={displayStage !== 'idle' ? 0.3 : 0.1}
                    className="animate-pulse"
                    style={{ animationDelay: '0.2s' }}
                  />
                </svg>
              )}
            </div>
          </div>

          {/* Stage title and description */}
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-1.5">
            {info.label}
            {displayStage !== 'complete' && (
              <span className="inline-flex gap-1 ml-2">
                {dots.map((active, i) => (
                  <span
                    key={i}
                    className={`inline-block w-1 h-1 rounded-full ${active ? 'bg-indigo-500' : 'bg-slate-300'}`}
                  />
                ))}
              </span>
            )}
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">{info.description}</p>

          {/* Stage indicators */}
          <div className="space-y-2 text-left bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4 mb-6">
            {STAGE_ORDER.map((stageKey) => {
              const isActive = stageKey === displayStage;
              const isDone = STAGE_ORDER.indexOf(stageKey) < currentStageIndex;
              return (
                <div
                  key={stageKey}
                  className={`flex items-center gap-3 transition-all duration-300 ${
                    isDone || isActive ? 'opacity-100' : 'opacity-50'
                  }`}
                >
                  <div
                    className={`flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                      isDone
                        ? 'bg-emerald-500 border-emerald-500'
                        : isActive
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30'
                          : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {isDone ? (
                      <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    ) : isActive ? (
                      <span className="w-2 h-2 bg-indigo-500 rounded-full animate-pulse" />
                    ) : null}
                  </div>
                  <span className={`text-sm font-medium ${isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-300'}`}>
                    {STAGE_INFO[stageKey].label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Progress percentage */}
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {progress}% complete
          </div>
        </div>
      </div>
    </div>
  );
}

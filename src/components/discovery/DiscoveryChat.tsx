'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface BusinessProfile {
  businessName: string;
  businessDescription: string;
  industry: string;
  targetAudience: string;
  competitors: string[];
  goals: string[];
  budget: number;
  platforms: string[];
  tone: string;
  painPoints: string[];
  businessLocation?: string;
  serviceArea?: string;
  targetGeographies?: string[];
  languages?: string[];
  currency?: string;
  timezone?: string;
}

const ADAPTIVE_TRIGGER_KEYS = ['industry', 'goals'];

const DISCOVERY_QUESTIONS = [
  {
    id: 'intro',
    question: "Hello! I'm your AI marketing strategist. Let's build a winning strategy for your business. What's the name of your company?",
    key: 'businessName'
  },
  {
    id: 'description',
    question: "What does your business do? Please describe your products or services.",
    key: 'businessDescription'
  },
  {
    id: 'industry',
    question: "What industry are you in? (e.g., e-commerce, SaaS, growth partner, consulting, etc.)",
    key: 'industry'
  },
  {
    id: 'audience',
    question: "Who is your ideal customer? Describe their demographics, interests, and pain points.",
    key: 'targetAudience'
  },
  {
    id: 'competitors',
    question: "Who are your main competitors? List 3-5 competitors.",
    key: 'competitors'
  },
  {
    id: 'goals',
    question: "What are your primary marketing goals? (e.g., lead generation, sales, brand awareness, engagement)",
    key: 'goals'
  },
  {
    id: 'budget',
    question: "What's your monthly marketing budget? (in USD or your local currency)",
    key: 'budget'
  },
  {
    id: 'platforms',
    question: "Which digital platforms are you interested in? (e.g., Instagram, Facebook, TikTok, LinkedIn, Twitter)",
    key: 'platforms'
  },
  {
    id: 'tone',
    question: "How should your brand voice sound? (e.g., professional, casual, humorous, inspirational, educational)",
    key: 'tone'
  },
  {
    id: 'painpoints',
    question: "What are your biggest marketing challenges right now?",
    key: 'painPoints'
  },
  {
    id: 'location',
    question: "Where is your business based? (city, state/province, country — e.g. Mumbai, Maharashtra, India)",
    key: 'businessLocation'
  },
  {
    id: 'serviceArea',
    question: "What's your primary service area? (local, regional, national, or international)",
    key: 'serviceArea'
  },
  {
    id: 'targetMarkets',
    question: "Which specific markets/regions do you target? (e.g. India - Mumbai, India - Delhi, UAE, UK)",
    key: 'targetGeographies'
  },
  {
    id: 'languages',
    question: "What languages will your content use? (e.g. English, Hindi, Arabic)",
    key: 'languages'
  },
  {
    id: 'currency',
    question: "What currency do you use for budgeting? (e.g. USD, INR, EUR)",
    key: 'currency'
  }
];

interface DiscoveryChatProps {
  clientId?: string;
  onComplete?: (profile: BusinessProfile) => void;
}

export default function DiscoveryChat({ clientId, onComplete }: DiscoveryChatProps) {
  const router = useRouter();
  const apiFetch = useDashboardFetch();
  const [messages, setMessages] = useState<Message[]>([]);
  const [businessProfile, setBusinessProfile] = useState<Partial<BusinessProfile>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSavingProgress, setIsSavingProgress] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState<number | null>(null);
  const [adaptiveQuestions, setAdaptiveQuestions] = useState<string[]>([]);
  const [adaptiveQuestionIndex, setAdaptiveQuestionIndex] = useState(0);
  const [followUpQa, setFollowUpQa] = useState<{ q: string; a: string }[]>([]);
  const [completionStatus, setCompletionStatus] = useState<'saving' | 'generating' | 'done' | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const inAdaptivePhase = adaptiveQuestions.length > 0;
  const currentAdaptiveQuestion = inAdaptivePhase ? adaptiveQuestions[adaptiveQuestionIndex] : null;
  const currentQuestion = DISCOVERY_QUESTIONS[currentQuestionIndex];
  const _displayQuestion = currentAdaptiveQuestion ?? currentQuestion?.question ?? '';
  const isComplete = !inAdaptivePhase && currentQuestionIndex >= DISCOVERY_QUESTIONS.length;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (redirectCountdown == null) return;
    if (redirectCountdown <= 0) {
      setRedirectCountdown(null);
      if (clientId) router.push(`/dashboard/${clientId}`);
      return;
    }
    const id = setTimeout(() => setRedirectCountdown((c) => (c != null ? c - 1 : c)), 1000);
    return () => clearTimeout(id);
  }, [redirectCountdown, clientId, router]);

  const [hasLoadedExisting, setHasLoadedExisting] = useState(false);
  const [resumePrompt, setResumePrompt] = useState<{
    clientName: string;
    profile: Partial<BusinessProfile>;
    messages: Message[];
    questionIndex: number;
  } | null>(null);

  useEffect(() => {
    if (messages.length === 0 && !resumePrompt) {
      const firstMessage: Message = {
        role: 'assistant',
        content: DISCOVERY_QUESTIONS[0].question
      };
      setMessages([firstMessage]);
    }
  }, [resumePrompt]);

  useEffect(() => {
    if (!clientId || hasLoadedExisting) return;
    let cancelled = false;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15_000);
    apiFetch(`/api/clients/${clientId}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((client) => {
        if (!client || cancelled) return;
        const profile: Partial<BusinessProfile> = {
          businessName: client.businessName,
          businessDescription: client.businessDescription,
          industry: client.industry,
          targetAudience: client.targetAudience,
          competitors: Array.isArray(client.competitorWebsites) ? client.competitorWebsites : [],
          goals: Array.isArray(client.marketingGoals) ? client.marketingGoals : [],
          budget: typeof client.budget === 'object' && client.budget?.monthly != null ? client.budget.monthly : undefined,
          platforms: Array.isArray(client.preferredPlatforms) ? client.preferredPlatforms : [],
          tone: client.brandTone,
          painPoints: Array.isArray(client.painPoints) ? client.painPoints : [],
          businessLocation: client.businessLocation,
          serviceArea: client.serviceArea,
          targetGeographies: Array.isArray(client.targetGeographies) ? client.targetGeographies : [],
          languages: Array.isArray(client.languages) ? client.languages : [],
          currency: client.currency ?? 'USD',
        };
        const filled = Object.entries(profile).filter(([, v]) => v !== undefined && v !== null && v !== '' && (Array.isArray(v) ? v.length > 0 : true));
        if (filled.length === 0) {
          setHasLoadedExisting(true);
          return;
        }
        const firstEmpty = DISCOVERY_QUESTIONS.findIndex((q) => {
          const v = profile[q.key as keyof BusinessProfile];
          return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
        });
        const index = firstEmpty >= 0 ? firstEmpty : DISCOVERY_QUESTIONS.length;
        const buildMessages: Message[] = [];
        for (let i = 0; i < index; i++) {
          const q = DISCOVERY_QUESTIONS[i];
          buildMessages.push({ role: 'assistant', content: q.question });
          const val = profile[q.key as keyof BusinessProfile];
          const display = Array.isArray(val) ? val.join(', ') : String(val ?? '');
          buildMessages.push({ role: 'user', content: display });
        }
        if (index < DISCOVERY_QUESTIONS.length) {
          buildMessages.push({ role: 'assistant', content: DISCOVERY_QUESTIONS[index].question });
        }
        setResumePrompt({
          clientName: client.businessName ?? 'this brand',
          profile,
          messages: buildMessages,
          questionIndex: index,
        });
        setHasLoadedExisting(true);
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(timeoutId);
        setHasLoadedExisting(true);
      });
    return () => { cancelled = true; clearTimeout(timeoutId); };
  }, [clientId, apiFetch, hasLoadedExisting]);

  const saveProgress = (profile: Partial<BusinessProfile>) => {
    if (!clientId || Object.keys(profile).length === 0) return;
    setIsSavingProgress(true);
    const payload: Record<string, unknown> = { ...profile };
    const minDisplayMs = 400;
    const start = Date.now();
    apiFetch(`/api/clients/${clientId}/discovery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .catch(() => {})
      .finally(() => {
        const elapsed = Date.now() - start;
        const remaining = Math.max(0, minDisplayMs - elapsed);
        setTimeout(() => setIsSavingProgress(false), remaining);
      });
  };

  const advanceToNextMain = (nextIndex: number, profileToUse?: Partial<BusinessProfile>) => {
    if (nextIndex >= DISCOVERY_QUESTIONS.length) {
      setCurrentQuestionIndex(nextIndex);
      setIsLoading(true);
      handleDiscoveryComplete(profileToUse ?? businessProfile);
      return;
    }
    const next = DISCOVERY_QUESTIONS[nextIndex];
    setMessages(prev => [...prev, { role: 'assistant', content: next.question }]);
    setCurrentQuestionIndex(nextIndex);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userInput.trim()) return;

    const newUserMessage: Message = { role: 'user', content: userInput };
    setMessages(prev => [...prev, newUserMessage]);
    const inputVal = userInput.trim();
    setUserInput('');

    if (inAdaptivePhase && currentAdaptiveQuestion) {
      setFollowUpQa(prev => [...prev, { q: currentAdaptiveQuestion, a: inputVal }]);
      if (adaptiveQuestionIndex + 1 < adaptiveQuestions.length) {
        setMessages(prev => [...prev, { role: 'assistant', content: adaptiveQuestions[adaptiveQuestionIndex + 1] }]);
        setAdaptiveQuestionIndex(prev => prev + 1);
      } else {
        setAdaptiveQuestions([]);
        setAdaptiveQuestionIndex(0);
        advanceToNextMain(currentQuestionIndex + 1);
      }
      return;
    }

    const key = currentQuestion.key as keyof BusinessProfile;
    let nextProfile: Partial<BusinessProfile>;
    if (key === 'competitors' || key === 'goals' || key === 'platforms' || key === 'painPoints' || key === 'targetGeographies' || key === 'languages') {
      const arrayValue = inputVal.split(',').map(item => item.trim()).filter(Boolean);
      nextProfile = { ...businessProfile, [key]: arrayValue };
      setBusinessProfile(prev => ({ ...prev, [key]: arrayValue }));
    } else if (key === 'budget') {
      const num = parseFloat(inputVal.replace(/[^0-9.]/g, ''));
      nextProfile = { ...businessProfile, [key]: num };
      setBusinessProfile(prev => ({ ...prev, [key]: num }));
    } else {
      nextProfile = { ...businessProfile, [key]: inputVal };
      setBusinessProfile(prev => ({ ...prev, [key]: inputVal }));
    }

    if (ADAPTIVE_TRIGGER_KEYS.includes(key) && clientId) {
      setIsLoading(true);
      const profileForApi = key === 'goals' ? { ...nextProfile, goals: nextProfile.goals ?? [] } : nextProfile;
      saveProgress(profileForApi);
      try {
        const res = await apiFetch(`/api/clients/${clientId}/discovery/follow-ups`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lastKey: key, lastValue: inputVal, businessProfile: profileForApi }),
        });
        const data = res.ok ? await res.json() : {};
        const questions: string[] = Array.isArray(data.questions) ? data.questions : [];
        if (questions.length > 0) {
          setAdaptiveQuestions(questions);
          setAdaptiveQuestionIndex(0);
          setMessages(prev => [...prev, { role: 'assistant', content: questions[0] }]);
        } else {
          advanceToNextMain(currentQuestionIndex + 1);
        }
      } catch {
        advanceToNextMain(currentQuestionIndex + 1);
      } finally {
        setIsLoading(false);
      }
    } else {
      saveProgress(nextProfile);
      const nextIdx = currentQuestionIndex + 1;
      if (nextIdx >= DISCOVERY_QUESTIONS.length) {
        advanceToNextMain(nextIdx, nextProfile);
      } else {
        setIsLoading(true);
        setTimeout(() => {
          advanceToNextMain(nextIdx);
          setIsLoading(false);
        }, 800);
      }
    }
  };

  const handleDiscoveryComplete = async (profileOverride?: Partial<BusinessProfile>) => {
    const profile = profileOverride ?? businessProfile;
    setIsLoading(true);
    setCompletionStatus('saving');
    try {
      const payload: Record<string, unknown> = { ...profile };
      if (followUpQa.length > 0) payload.discoveryExtras = { followUpQa };
      const discoveryController = new AbortController();
      const discoveryTimeoutId = setTimeout(() => discoveryController.abort(), 30_000);
      const response = await apiFetch(`/api/clients/${clientId}/discovery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: discoveryController.signal,
      });
      clearTimeout(discoveryTimeoutId);

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const msg = data?.error || (response.status === 402 ? 'Insufficient credits.' : response.status === 429 ? 'Too many requests. Please wait.' : 'Failed to save discovery data.');
        throw new Error(msg);
      }

      const completionMessage: Message = {
        role: 'assistant',
        content: '🎉 Great! I\'ve gathered all the information I need. Now generating your personalized marketing strategy (this may take 1–2 minutes)...'
      };
      setMessages(prev => [...prev, completionMessage]);
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setCompletionStatus('generating');

      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 120_000); // 2 min for AI
        const strategyRes = await apiFetch(`/api/clients/${clientId}/strategy`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            businessName: profile.businessName,
            businessDescription: profile.businessDescription,
            industry: profile.industry,
            targetAudience: profile.targetAudience,
            competitors: profile.competitors,
            goals: profile.goals,
            budget: profile.budget,
            platforms: profile.platforms,
            tone: profile.tone,
            painPoints: profile.painPoints,
            businessLocation: profile.businessLocation,
            serviceArea: profile.serviceArea,
            targetGeographies: profile.targetGeographies,
            languages: profile.languages,
            currency: profile.currency ?? 'USD',
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        if (strategyRes.status === 402) {
          setCompletionStatus('done');
          const data = await strategyRes.json().catch(() => ({}));
          const msg: Message = {
            role: 'assistant',
            content: (data.error || 'Insufficient credits to generate strategy.') + ' Check Usage & billing or contact your admin. You can still view the client and regenerate strategy later when credits are added.'
          };
          setMessages(prev => [...prev, msg]);
        } else if (!strategyRes.ok) {
          setCompletionStatus('done');
          const data = await strategyRes.json().catch(() => ({}));
          const errMsg = data?.error || (strategyRes.status === 503 ? 'AI is not configured. Set CLAUDE_API_KEY on clients-service (Railway) and redeploy. Get a key from console.anthropic.com.' : 'Strategy generation failed. You can try again from the Strategy tab.');
          setMessages(prev => [
            ...prev,
            { role: 'assistant', content: '✅ Your discovery data was saved successfully.' },
            { role: 'assistant', content: errMsg + ' Use the button below to view your client — you can generate the strategy from the Strategy tab later.' },
          ]);
        } else {
          setCompletionStatus('done');
        }
      } catch (err) {
        setCompletionStatus('done');
        const isTimeout = err instanceof Error && err.name === 'AbortError';
        setMessages(prev => [
          ...prev,
          { role: 'assistant', content: '✅ Your discovery data was saved successfully.' },
          {
            role: 'assistant',
            content: isTimeout
              ? 'Strategy generation is taking longer than usual. Go to the Strategy tab to generate or try again.'
              : 'Strategy generation failed or the request timed out. Go to the Strategy tab to try again.',
          },
        ]);
      }

      if (onComplete) {
        onComplete(profile as BusinessProfile);
      } else if (clientId) {
        setRedirectCountdown(5);
      }
    } catch (error) {
      setCompletionStatus('done');
      console.error('Error saving discovery:', error);
      const isAbort = error instanceof Error && error.name === 'AbortError';
      const msg = isAbort
        ? 'Request timed out. Please try again or go to the client and use the Strategy tab.'
        : (error instanceof Error ? error.message : 'Oops! There was an error saving. Please try again.');
      const errorMessage: Message = {
        role: 'assistant',
        content: msg.includes('credit') ? `${msg} Check Usage & billing.` : msg
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const totalSteps = DISCOVERY_QUESTIONS.length + (adaptiveQuestions.length || 0);
  const doneSteps = currentQuestionIndex + (inAdaptivePhase ? adaptiveQuestionIndex : 0) + 1;
  const progress = totalSteps > 0 ? Math.min(100, (doneSteps / totalSteps) * 100) : ((currentQuestionIndex + 1) / DISCOVERY_QUESTIONS.length) * 100;

  if (resumePrompt) {
    const progressPct = Math.round((resumePrompt.questionIndex / DISCOVERY_QUESTIONS.length) * 100);
    return (
      <div className="flex flex-col h-full bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8 max-w-md w-full text-center">
            <h2 className="text-xl font-semibold text-slate-900 mb-2">Continue from where you left off?</h2>
            <p className="text-slate-600 mb-6">
              We found saved discovery for <strong>{resumePrompt.clientName}</strong>. You had completed about {progressPct}% of the questions.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={() => {
                  setBusinessProfile(resumePrompt.profile);
                  setMessages(resumePrompt.messages);
                  setCurrentQuestionIndex(resumePrompt.questionIndex);
                  setResumePrompt(null);
                }}
                className="px-6 py-3 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition-colors"
              >
                Continue from where I left off
              </button>
              <button
                type="button"
                onClick={() => {
                  setResumePrompt(null);
                  setMessages([{ role: 'assistant', content: DISCOVERY_QUESTIONS[0].question }]);
                  setBusinessProfile({});
                  setCurrentQuestionIndex(0);
                }}
                className="px-6 py-3 bg-slate-100 text-slate-700 font-medium rounded-xl hover:bg-slate-200 transition-colors"
              >
                Start over
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gradient-to-br from-slate-50 to-slate-100">
      <div className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-xl font-semibold text-slate-900">Business Discovery</h2>
          <span className="text-sm text-slate-600 flex items-center gap-2">
            {isSavingProgress && (
              <span className="inline-flex gap-1" aria-label="Saving progress">
                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </span>
            )}
            {Math.round(progress)}% complete
          </span>
        </div>
        <div className="w-full bg-slate-200 rounded-full h-2">
          <div
            className="bg-gradient-to-r from-blue-500 to-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
        {messages.map((message, idx) => (
          <div
            key={idx}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-md px-4 py-3 rounded-lg ${
                message.role === 'user'
                  ? 'bg-blue-600 text-white rounded-br-none'
                  : 'bg-white text-slate-900 border border-slate-200 rounded-bl-none'
              }`}
            >
              <p className="text-sm">{message.content}</p>
            </div>
          </div>
        ))}

        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 px-4 py-3 rounded-lg rounded-bl-none">
              <div className="flex space-x-2">
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {!isComplete && !isLoading && (
        <form onSubmit={handleSubmit} className="border-t border-slate-200 bg-white px-6 py-4">
          <div className="flex gap-3">
            <input
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="Type your answer..."
              className="flex-1 px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled={isLoading}
              autoFocus
            />
            <button
              type="submit"
              disabled={!userInput.trim() || isLoading}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Send
            </button>
          </div>
        </form>
      )}

      {isComplete && (
        <div className="border-t border-slate-200 bg-white px-6 py-4">
          <div className="flex flex-col items-center justify-center gap-3 text-sm text-slate-600">
            <div className="flex items-center gap-2">
              {(isLoading || isSavingProgress) && (
                <span className="inline-flex gap-1" aria-label="Processing">
                  <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </span>
              )}
              <span>
                {redirectCountdown != null && redirectCountdown > 0
                  ? `Redirecting in ${redirectCountdown}s...`
                  : isLoading
                    ? (completionStatus === 'saving'
                      ? 'Saving your answers...'
                      : completionStatus === 'generating'
                        ? 'Generating your strategy (1–2 min)...'
                        : 'Generating your strategy...')
                    : isSavingProgress
                      ? 'Saving progress...'
                      : 'Processing...'}
              </span>
            </div>
            {clientId && (
              <div className="flex flex-col items-center gap-1">
                <p className="text-xs text-slate-500">Your answers are saved. You can leave anytime.</p>
                <button
                  type="button"
                  onClick={() => router.push(`/dashboard/${clientId}`)}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors"
                >
                  {isLoading ? 'Go to client (strategy generating in background)' : 'Go to client →'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

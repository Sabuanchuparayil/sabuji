'use client';

import { logBackgroundError } from '@/lib/log-background-error';

import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import { useWhiteLabel } from '@/components/providers/WhiteLabelProvider';
import { notify } from '@/lib/notify';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

function profileGet<K extends keyof BusinessProfile>(p: Partial<BusinessProfile>, k: K): BusinessProfile[K] | undefined {
  if (!Object.prototype.hasOwnProperty.call(p, k)) return undefined;
  // eslint-disable-next-line security/detect-object-injection -- k is a validated keyof BusinessProfile
  return p[k];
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
  clientNotes?: string | null;
  businessLocation?: string;
  serviceArea?: string | null;
  targetGeographies?: string[] | null;
  languages?: string[] | null;
  currency?: string | null;
  timezone?: string;
}

type DiscoveryPhase = 'Brand' | 'Audience' | 'Goals' | 'Channels' | 'Context';

type ChipMode = 'submit' | 'append';

interface DiscoveryQuestionDef {
  id: string;
  question: string;
  key: keyof BusinessProfile;
  phase: DiscoveryPhase;
  options?: string[];
  chipMode?: ChipMode;
  multiline?: boolean;
  optional?: boolean;
  arrayPreview?: boolean;
}

const ADAPTIVE_TRIGGER_KEYS = ['industry', 'goals', 'competitors', 'painPoints', 'targetAudience'] as const;

const BASE_DISCOVERY_QUESTIONS: DiscoveryQuestionDef[] = [
  {
    id: 'intro',
    question: "Hello! I'm your strategy assistant. Let's build a winning strategy for your business. What's the name of your company?",
    key: 'businessName',
    phase: 'Brand',
  },
  {
    id: 'description',
    question: "What does your business do? Please describe your products or services.",
    key: 'businessDescription',
    phase: 'Brand',
    multiline: true,
  },
  {
    id: 'industry',
    question: 'What industry are you in?',
    key: 'industry',
    phase: 'Brand',
    options: [
      'E-commerce',
      'SaaS',
      'Agency/Consulting',
      'Retail',
      'F&B',
      'Healthcare',
      'Real Estate',
      'Finance',
      'Education',
      'Other',
    ],
    chipMode: 'submit',
  },
  {
    id: 'audience',
    question: "Who is your ideal customer? Describe their demographics, interests, and pain points.",
    key: 'targetAudience',
    phase: 'Audience',
    multiline: true,
  },
  {
    id: 'competitors',
    question: 'Who are your main competitors? List 3–5 competitors (comma-separated).',
    key: 'competitors',
    phase: 'Audience',
    arrayPreview: true,
  },
  {
    id: 'goals',
    question: "What are your primary marketing goals? (e.g., lead generation, sales, brand awareness, engagement)",
    key: 'goals',
    phase: 'Goals',
    arrayPreview: true,
  },
  {
    id: 'budget',
    question: "What's your monthly marketing budget? (in USD or your local currency)",
    key: 'budget',
    phase: 'Goals',
  },
  {
    id: 'platforms',
    question: 'Which digital platforms are you interested in?',
    key: 'platforms',
    phase: 'Channels',
    options: [
      'Instagram',
      'Facebook',
      'TikTok',
      'LinkedIn',
      'X',
      'YouTube',
      'Pinterest',
      'Snapchat',
    ],
    chipMode: 'append',
    arrayPreview: true,
  },
  {
    id: 'tone',
    question: 'How should your brand voice sound?',
    key: 'tone',
    phase: 'Channels',
    options: ['Professional', 'Casual', 'Inspirational', 'Humorous', 'Educational', 'Authoritative'],
    chipMode: 'submit',
  },
  {
    id: 'painpoints',
    question: 'What are your biggest marketing challenges right now?',
    key: 'painPoints',
    phase: 'Channels',
    multiline: true,
    arrayPreview: true,
  },
  {
    id: 'clientNotes',
    question:
      "Is there anything else we should know? Share your marketing vision, upcoming launches, past campaign learnings, seasonal priorities, or anything Sabuji should consider when building your strategy.",
    key: 'clientNotes',
    phase: 'Context',
    multiline: true,
    optional: true,
  },
  {
    id: 'serviceArea',
    question:
      'What is your primary service or delivery scope? (how far you operate — different from marketing targets next)',
    key: 'serviceArea',
    phase: 'Context',
    options: ['Local', 'Regional', 'National', 'International'],
    chipMode: 'submit',
    optional: true,
  },
  {
    id: 'targetMarkets',
    question:
      'Which specific cities, regions, or countries should your marketing campaigns prioritize? (comma-separated)',
    key: 'targetGeographies',
    phase: 'Context',
    arrayPreview: true,
    optional: true,
  },
  {
    id: 'languages',
    question: 'What languages will your content use? (e.g. English, Hindi, Arabic)',
    key: 'languages',
    phase: 'Context',
    arrayPreview: true,
    optional: true,
  },
  {
    id: 'currency',
    question: 'What currency do you use for budgeting? (e.g. USD, INR, EUR)',
    key: 'currency',
    phase: 'Context',
    optional: true,
  },
];

const FIELD_LABELS: Partial<Record<keyof BusinessProfile, string>> = {
  businessName: 'Company name',
  businessDescription: 'What you do',
  industry: 'Industry',
  targetAudience: 'Ideal customer',
  competitors: 'Competitors',
  goals: 'Marketing goals',
  budget: 'Monthly budget',
  platforms: 'Platforms',
  tone: 'Brand tone',
  painPoints: 'Challenges',
  clientNotes: 'Additional context',
  serviceArea: 'Service area',
  targetGeographies: 'Target markets',
  languages: 'Languages',
  currency: 'Currency',
};

function formatProfileValue(key: keyof BusinessProfile, v: unknown): string {
  if (v === undefined || v === null) return '—';
  if (Array.isArray(v)) return v.length ? v.join(', ') : '—';
  return String(v);
}

function botInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AI';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

interface DiscoveryChatProps {
  clientId?: string;
  onComplete?: (profile: BusinessProfile) => void;
}

export default function DiscoveryChat({ clientId, onComplete }: DiscoveryChatProps) {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const apiFetch = useDashboardFetch();
  const { discoveryBotName } = useWhiteLabel();
  const discoveryQuestions = useMemo(() => {
    const intro = `Hello! I'm ${discoveryBotName}. Let's build a winning strategy for your business. What's the name of your company?`;
    return BASE_DISCOVERY_QUESTIONS.map((q, i) => (i === 0 ? { ...q, question: intro } : q));
  }, [discoveryBotName]);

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
  const [completionStatus, setCompletionStatus] = useState<'saving' | 'done' | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const competitorSuggestFetchedRef = useRef(false);

  const [competitorSuggestions, setCompetitorSuggestions] = useState<
    Array<{ name: string; websiteUrl: string; reasoning: string; market: string; verified: boolean }>
  >([]);
  const [competitorSuggestLoading, setCompetitorSuggestLoading] = useState(false);
  const [competitorSuggestError, setCompetitorSuggestError] = useState<string | null>(null);
  const [competitorSelected, setCompetitorSelected] = useState<Set<string>>(new Set());
  const [competitorManual, setCompetitorManual] = useState('');

  const industrySampleGateRef = useRef(false);
  const [showSamplePanel, setShowSamplePanel] = useState(false);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [sampleCaption, setSampleCaption] = useState<string | null>(null);

  const inAdaptivePhase = adaptiveQuestions.length > 0;
  const currentAdaptiveQuestion = inAdaptivePhase ? adaptiveQuestions.at(adaptiveQuestionIndex) ?? null : null;
  const currentQuestion = discoveryQuestions.at(currentQuestionIndex);
  const currentPhase = currentQuestion?.phase ?? 'Brand';
  const isComplete = !inAdaptivePhase && currentQuestionIndex >= discoveryQuestions.length;

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, showSummary]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [userInput, currentQuestion?.multiline]);

  useEffect(() => {
    if (currentQuestion?.id !== 'competitors') {
      competitorSuggestFetchedRef.current = false;
    }
  }, [currentQuestion?.id]);

  useEffect(() => {
    if (currentQuestion?.id !== 'competitors' || !clientId || competitorSuggestFetchedRef.current) return;
    competitorSuggestFetchedRef.current = true;
    setCompetitorSuggestLoading(true);
    setCompetitorSuggestError(null);
    apiFetch(`/api/clients/${clientId}/competitors/suggest`, { method: 'POST' })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          const errMsg = typeof data.error === 'string' ? data.error : null;
          setCompetitorSuggestError(errMsg);
          setCompetitorSuggestions([]);
          return;
        }
        const items = Array.isArray(data?.suggestions) ? data.suggestions : [];
        setCompetitorSuggestions(items);
        if (items.length === 0 && typeof data.error === 'string') {
          setCompetitorSuggestError(data.error);
        }
        const sel = new Set<string>();
        items.slice(0, 5).forEach((it: { websiteUrl?: string }) => {
          if (it.websiteUrl) sel.add(it.websiteUrl);
        });
        setCompetitorSelected(sel);
      })
      .catch(() => {
        setCompetitorSuggestError('Could not reach the server. Enter competitors manually.');
      })
      .finally(() => setCompetitorSuggestLoading(false));
  }, [currentQuestion?.id, clientId, apiFetch]);

  useEffect(() => {
    if (redirectCountdown == null) return;
    if (redirectCountdown <= 0) {
      setRedirectCountdown(null);
      if (clientId) routerRef.current.push(`/dashboard/${clientId}`);
      return;
    }
    const id = setTimeout(() => setRedirectCountdown((c) => (c != null ? c - 1 : c)), 1000);
    return () => clearTimeout(id);
  }, [redirectCountdown, clientId]);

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
        content: discoveryQuestions[0].question,
      };
      setMessages([firstMessage]);
    }
  }, [resumePrompt, messages.length, discoveryQuestions]);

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
          budget:
            typeof client.budget === 'object' && client.budget?.monthly != null
              ? client.budget.monthly
              : undefined,
          platforms: Array.isArray(client.preferredPlatforms) ? client.preferredPlatforms : [],
          tone: client.brandTone,
          painPoints: Array.isArray(client.painPoints) ? client.painPoints : [],
          clientNotes: client.clientNotes ?? undefined,
          businessLocation: client.businessLocation,
          serviceArea: client.serviceArea,
          targetGeographies: Array.isArray(client.targetGeographies) ? client.targetGeographies : [],
          languages: Array.isArray(client.languages) ? client.languages : [],
          currency: client.currency ?? 'USD',
        };
        const filled = Object.entries(profile).filter(
          ([, v]) =>
            v !== undefined && v !== null && v !== '' && (Array.isArray(v) ? v.length > 0 : true)
        );
        if (filled.length === 0) {
          setHasLoadedExisting(true);
          return;
        }
        const firstEmpty = discoveryQuestions.findIndex((q) => {
          if (q.optional) return false;
          const v = profile[q.key as keyof BusinessProfile];
          return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
        });
        const index = firstEmpty >= 0 ? firstEmpty : discoveryQuestions.length;
        const buildMessages: Message[] = [];
        for (let i = 0; i < index; i++) {
          const q = discoveryQuestions.at(i);
          if (!q) continue;
          buildMessages.push({ role: 'assistant', content: q.question });
          const val = profileGet(profile, q.key as keyof BusinessProfile);
          const isEmpty = val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0);
          const display = isEmpty ? 'Skipped' : Array.isArray(val) ? val.join(', ') : String(val ?? '');
          buildMessages.push({ role: 'user', content: display });
        }
        if (index < discoveryQuestions.length) {
          buildMessages.push({ role: 'assistant', content: discoveryQuestions.at(index)!.question });
        }
        setResumePrompt({
          clientName: client.businessName ?? 'this brand',
          profile,
          messages: buildMessages,
          questionIndex: index,
        });
        setHasLoadedExisting(true);
      })
      .catch((e) => logBackgroundError("background", e))
      .finally(() => {
        clearTimeout(timeoutId);
        setHasLoadedExisting(true);
      });
    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [clientId, apiFetch, hasLoadedExisting, discoveryQuestions]);

  const saveProgress = (profile: Partial<BusinessProfile>) => {
    if (!clientId || Object.keys(profile).length === 0) return;
    setIsSavingProgress(true);
    const payload = sanitizePayload(profile);
    const minDisplayMs = 400;
    const start = Date.now();
    apiFetch(`/api/clients/${clientId}/discovery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
      .catch((e) => logBackgroundError("background", e))
      .finally(() => {
        const elapsed = Date.now() - start;
        const remaining = Math.max(0, minDisplayMs - elapsed);
        setTimeout(() => setIsSavingProgress(false), remaining);
      });
  };

  const sanitizePayload = useCallback((profile: Partial<BusinessProfile>) => {
    const out = new Map<string, unknown>();
    for (const [k, v] of Object.entries(profile)) {
      if (v === null || v === undefined) continue;
      if (Array.isArray(v) && v.length === 0 && ['targetGeographies', 'languages'].includes(k)) continue;
      out.set(k, v);
    }
    return Object.fromEntries(out);
  }, []);

  const clearProfileFromIndex = useCallback(
    (fromIndex: number) => {
      const keysToRemove = new Set<string>(discoveryQuestions.slice(fromIndex).map((q) => q.key));
      setBusinessProfile((prev) => {
        const kept = Object.entries(prev).filter(([k]) => !keysToRemove.has(k));
        return Object.fromEntries(kept) as Partial<BusinessProfile>;
      });
    },
    [discoveryQuestions]
  );

  const goToSummary = useCallback(() => {
    setShowSummary(true);
  }, []);

  const advanceToNextMain = (nextIndex: number) => {
    const offerSample = industrySampleGateRef.current && !!clientId;
    industrySampleGateRef.current = false;
    if (offerSample) {
      setShowSamplePanel(true);
      setSampleCaption(null);
    }
    if (nextIndex >= discoveryQuestions.length) {
      setCurrentQuestionIndex(nextIndex);
      goToSummary();
      return;
    }
    const nextQ = discoveryQuestions.at(nextIndex);
    if (!nextQ) return;
    setMessages((prev) => [...prev, { role: 'assistant', content: nextQ.question }]);
    setCurrentQuestionIndex(nextIndex);
  };

  const generateSamplePost = useCallback(async () => {
    if (!clientId) return;
    setSampleBusy(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/content`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ platform: 'instagram', language: 'en', contentType: 'post' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        notify.error(typeof data.error === 'string' ? data.error : 'Could not generate sample');
        return;
      }
      const cap = typeof data.caption === 'string' ? data.caption : '';
      if (cap) {
        setSampleCaption(cap);
        notify.success('Sample caption below — keep going with discovery when you’re ready.');
        return;
      }
      if (data?.id && typeof data.id === 'string') {
        setSampleCaption(
          `Draft created (open Content calendar to edit). ID: ${data.id.slice(0, 8)}…`
        );
        notify.success('Sample draft added to your calendar');
        return;
      }
      notify.message('Generated — check your content calendar for new draft');
    } catch {
      notify.error('Sample generation failed');
    } finally {
      setSampleBusy(false);
    }
  }, [apiFetch, clientId]);

  useEffect(() => {
    const audienceIdx = discoveryQuestions.findIndex((q) => q.id === 'audience');
    if (audienceIdx < 0 || !showSamplePanel) return;
    if (currentQuestionIndex > audienceIdx) setShowSamplePanel(false);
  }, [currentQuestionIndex, discoveryQuestions, showSamplePanel]);

  const applyAnswerToProfile = (
    prev: Partial<BusinessProfile>,
    key: keyof BusinessProfile,
    raw: string
  ): Partial<BusinessProfile> => {
    if (
      key === 'competitors' ||
      key === 'goals' ||
      key === 'platforms' ||
      key === 'painPoints' ||
      key === 'targetGeographies' ||
      key === 'languages'
    ) {
      const arrayValue = raw.split(',').map((item) => item.trim()).filter(Boolean);
      return { ...prev, [key]: arrayValue };
    }
    if (key === 'budget') {
      const num = parseFloat(raw.replace(/[^0-9.]/g, ''));
      return { ...prev, [key]: num };
    }
    return { ...prev, [key]: raw };
  };

  const submitAnswer = async (rawInput: string) => {
    const inputVal = rawInput.trim();
    if (!inputVal) return;

    const newUserMessage: Message = { role: 'user', content: inputVal };
    setMessages((prev) => [...prev, newUserMessage]);
    setUserInput('');

    if (inAdaptivePhase && currentAdaptiveQuestion) {
      setFollowUpQa((prev) => [...prev, { q: currentAdaptiveQuestion, a: inputVal }]);
      if (adaptiveQuestionIndex + 1 < adaptiveQuestions.length) {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: adaptiveQuestions[adaptiveQuestionIndex + 1] },
        ]);
        setAdaptiveQuestionIndex((prev) => prev + 1);
      } else {
        setAdaptiveQuestions([]);
        setAdaptiveQuestionIndex(0);
        advanceToNextMain(currentQuestionIndex + 1);
      }
      return;
    }

    if (!currentQuestion) return;
    const key = currentQuestion.key as keyof BusinessProfile;
    const nextProfile = applyAnswerToProfile(businessProfile, key, inputVal);
    setBusinessProfile(nextProfile);

    if (key === 'industry' && clientId) industrySampleGateRef.current = true;

    if (ADAPTIVE_TRIGGER_KEYS.includes(key as (typeof ADAPTIVE_TRIGGER_KEYS)[number]) && clientId) {
      setIsLoading(true);
      const profileForApi =
        key === 'goals' ? { ...nextProfile, goals: nextProfile.goals ?? [] } : nextProfile;
      saveProgress(profileForApi);
      try {
        const res = await apiFetch(`/api/clients/${clientId}/discovery/follow-ups`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lastKey: key,
            lastValue: inputVal,
            businessProfile: profileForApi,
          }),
        });
        const data = res.ok ? await res.json() : {};
        const questions: string[] = Array.isArray(data.questions) ? data.questions : [];
        if (questions.length > 0) {
          setAdaptiveQuestions(questions);
          setAdaptiveQuestionIndex(0);
          setMessages((prev) => [...prev, { role: 'assistant', content: questions[0] }]);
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
      if (nextIdx >= discoveryQuestions.length) {
        advanceToNextMain(nextIdx);
      } else {
        setIsLoading(true);
        setTimeout(() => {
          advanceToNextMain(nextIdx);
          setIsLoading(false);
        }, 400);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitAnswer(userInput);
  };

  const handleSkip = () => {
    if (!currentQuestion?.optional || inAdaptivePhase) return;
    const key = currentQuestion.key as keyof BusinessProfile;
    const nextProfile = { ...businessProfile, [key]: null };
    setBusinessProfile(nextProfile);
    saveProgress(nextProfile);
    setMessages((prev) => [...prev, { role: 'user', content: 'Skipped' }]);
    const nextIdx = currentQuestionIndex + 1;
    if (nextIdx >= discoveryQuestions.length) {
      setCurrentQuestionIndex(nextIdx);
      goToSummary();
    } else {
      setIsLoading(true);
      setTimeout(() => {
        advanceToNextMain(nextIdx);
        setIsLoading(false);
      }, 200);
    }
  };

  const handleChip = (chip: string) => {
    if (!currentQuestion?.options?.length) return;
    const mode = currentQuestion.chipMode ?? 'submit';
    if (mode === 'submit') {
      setUserInput(chip);
      void submitAnswer(chip);
      return;
    }
    setUserInput((prev) => {
      const parts = prev.split(',').map((s) => s.trim()).filter(Boolean);
      if (parts.includes(chip)) return prev || chip;
      if (!prev.trim()) return chip;
      return `${prev.replace(/,\s*$/, '')}, ${chip}`;
    });
  };

  const goBack = () => {
    if (inAdaptivePhase || currentQuestionIndex <= 0 || showSummary) return;
    const i = currentQuestionIndex;
    const prevQ = discoveryQuestions.at(i - 1);
    if (!prevQ) return;
    const k = prevQ.key as keyof BusinessProfile;
    const v = profileGet(businessProfile, k);
    setMessages((prev) => prev.slice(0, -2));
    clearProfileFromIndex(i);
    setUserInput(formatProfileValue(k, v).replace(/^—$/, ''));
    setCurrentQuestionIndex(i - 1);
  };

  const handleDiscoveryComplete = async (profileOverride?: Partial<BusinessProfile>) => {
    const profile = profileOverride ?? businessProfile;
    setIsLoading(true);
    setCompletionStatus('saving');
    setShowSummary(false);
    try {
      const payload: Record<string, unknown> = sanitizePayload(profile);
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
        const msg =
          data?.error ||
          (response.status === 402
            ? 'Insufficient credits.'
            : response.status === 429
              ? 'Too many requests. Please wait.'
              : 'Failed to save discovery data.');
        throw new Error(msg);
      }

      setCompletionStatus('done');
      const successMessage: Message = {
        role: 'assistant',
        content:
          '🎉 All done! Your discovery data has been saved. Go to your brand dashboard and click "Generate strategy" on the Strategy tab to create your 90-day marketing strategy (uses 1 credit, takes 1–2 min).',
      };
      setMessages((prev) => [...prev, successMessage]);
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });

      if (onComplete) {
        onComplete(profile as BusinessProfile);
      } else if (clientId) {
        setRedirectCountdown(3);
      }
    } catch (error) {
      setCompletionStatus('done');
      setShowSummary(true);
      console.error('Error saving discovery:', error);
      const isAbort = error instanceof Error && error.name === 'AbortError';
      const msg = isAbort
        ? 'Request timed out. Please try again or go to the brand dashboard and use the Strategy tab.'
        : error instanceof Error
          ? error.message
          : 'Oops! There was an error saving. Please try again.';
      const errorMessage: Message = {
        role: 'assistant',
        content: msg.includes('credit') ? `${msg} Check Credits & Plans.` : msg,
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const editFieldFromSummary = (qIndex: number) => {
    setShowSummary(false);
    const msgs: Message[] = [];
    for (let i = 0; i < qIndex; i++) {
      const q = discoveryQuestions.at(i);
      if (!q) continue;
      msgs.push({ role: 'assistant', content: q.question });
      const val = profileGet(businessProfile, q.key as keyof BusinessProfile);
      const display = Array.isArray(val) ? val.join(', ') : String(val ?? '');
      msgs.push({ role: 'user', content: display });
    }
    const qTarget = discoveryQuestions.at(qIndex);
    if (!qTarget) return;
    msgs.push({ role: 'assistant', content: qTarget.question });
    setMessages(msgs);
    const k = qTarget.key as keyof BusinessProfile;
    const v = profileGet(businessProfile, k);
    setUserInput(formatProfileValue(k, v).replace(/^—$/, ''));
    clearProfileFromIndex(qIndex);
    setCurrentQuestionIndex(qIndex);
  };

  const arrayPreviewKeys = new Set(
    discoveryQuestions.filter((q) => q.arrayPreview).map((q) => q.key)
  );
  const previewChips =
    currentQuestion && arrayPreviewKeys.has(currentQuestion.key)
      ? userInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

  const totalMain = discoveryQuestions.length;
  const questionOrdinal = Math.min(currentQuestionIndex + 1, totalMain);
  const progressDen = totalMain;
  const progressNum = showSummary
    ? totalMain
    : inAdaptivePhase
      ? currentQuestionIndex + adaptiveQuestionIndex / Math.max(adaptiveQuestions.length, 1)
      : currentQuestionIndex;
  const progress =
    progressDen > 0 ? Math.min(100, (progressNum / progressDen) * 100) : 0;

  if (resumePrompt) {
    const progressPct = Math.round((resumePrompt.questionIndex / discoveryQuestions.length) * 100);
    return (
      <div className="flex flex-col h-full bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-lg border border-slate-200 dark:border-slate-700 p-8 max-w-md w-full text-center">
            <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100 mb-2">Continue from where you left off?</h2>
            <p className="text-slate-600 dark:text-slate-400 mb-6">
              We found saved discovery for <strong>{resumePrompt.clientName}</strong>. You had completed about{' '}
              {progressPct}% of the questions.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={() => {
                  setBusinessProfile(resumePrompt.profile);
                  setMessages(resumePrompt.messages);
                  setCurrentQuestionIndex(resumePrompt.questionIndex);
                  if (resumePrompt.questionIndex >= discoveryQuestions.length) {
                    setShowSummary(true);
                  }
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
                  setMessages([{ role: 'assistant', content: discoveryQuestions[0].question }]);
                  setBusinessProfile({});
                  setCurrentQuestionIndex(0);
                  setShowSummary(false);
                }}
                className="px-6 py-3 bg-slate-100 text-slate-700 font-medium rounded-xl hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                Start over
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const initials = botInitials(discoveryBotName);

  return (
    <div className="flex flex-col h-full bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      <div
        className="border-b border-slate-200/80 dark:border-slate-700/80 px-6 py-4 text-white shadow-sm"
        style={{
          background: `linear-gradient(135deg, var(--brand-primary, #4f46e5) 0%, color-mix(in srgb, var(--brand-primary, #6366f1) 75%, #1e1b4b) 100%)`,
        }}
      >
        <div className="flex justify-between items-start gap-3 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={goBack}
              disabled={inAdaptivePhase || currentQuestionIndex <= 0 || showSummary}
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-30 disabled:pointer-events-none transition-colors shrink-0"
              aria-label="Back"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold truncate">Business Discovery</h2>
              <p className="text-xs text-white/85 font-medium truncate">{currentPhase}</p>
            </div>
          </div>
          <div className="text-right text-sm text-white/90 shrink-0">
            <span className="flex items-center justify-end gap-2">
              {isSavingProgress && (
                <span className="inline-flex gap-1" aria-label="Saving progress">
                  <span className="w-1.5 h-1.5 bg-white rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 bg-white rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 bg-white rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </span>
              )}
              {showSummary ? 'Review' : `Question ${questionOrdinal} of ${totalMain}`} · {currentPhase} ·{' '}
              {showSummary ? `${totalMain}/${totalMain}` : `${questionOrdinal}/${totalMain}`} · {Math.round(progress)}%
            </span>
          </div>
        </div>
        <div className="w-full bg-white/25 rounded-full h-2">
          <div
            className="bg-white h-2 rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-4">
        {messages.map((message, idx) => (
          <div
            key={idx}
            className={`flex gap-2 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {message.role === 'assistant' && (
              <div
                className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-md"
                style={{ backgroundColor: 'var(--brand-primary, #4f46e5)' }}
                aria-hidden
              >
                {initials}
              </div>
            )}
            <div
              className={`max-w-[min(100%,28rem)] px-4 py-3 rounded-2xl text-sm ${
                message.role === 'user'
                  ? 'bg-indigo-600 text-white rounded-br-md'
                  : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-md shadow-sm'
              }`}
            >
              <p className="whitespace-pre-wrap">{message.content}</p>
            </div>
          </div>
        ))}

        {showSamplePanel && clientId && !showSummary && (
          <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/90 dark:bg-indigo-950/40 p-4 max-w-[min(100%,28rem)] mx-auto shadow-sm">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">Generate sample post now</p>
            <p className="text-xs text-[var(--text-secondary)] mb-3">
              Uses your brand name and industry from this chat. You can keep answering questions either way.
            </p>
            <button
              type="button"
              disabled={sampleBusy}
              onClick={() => void generateSamplePost()}
              className="w-full py-2 rounded-xl text-sm font-medium text-white mb-3 disabled:opacity-60"
              style={{ backgroundColor: 'var(--brand-primary, #4f46e5)' }}
            >
              {sampleBusy ? 'Generating…' : 'Generate sample post'}
            </button>
            {sampleCaption && (
              <div className="text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap rounded-lg bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-700 p-3 max-h-48 overflow-y-auto">
                {sampleCaption}
              </div>
            )}
          </div>
        )}

        {isLoading && (
          <div className="flex justify-start gap-2">
            <div
              className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white"
              style={{ backgroundColor: 'var(--brand-primary, #4f46e5)' }}
            >
              {initials}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 rounded-2xl rounded-bl-md shadow-sm">
              <div className="flex space-x-2">
                <div className="w-2 h-2 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce" />
                <div className="w-2 h-2 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                <div className="w-2 h-2 bg-slate-400 dark:bg-slate-500 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
              </div>
            </div>
          </div>
        )}

        {showSummary && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-sm max-w-lg mx-auto">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">Review your answers</h3>
            <ul className="space-y-3 text-sm">
              {discoveryQuestions.map((q, qi) => {
                const v = businessProfile[q.key as keyof BusinessProfile];
                if (v === undefined || v === null) return null;
                if (Array.isArray(v) && v.length === 0) return null;
                if (v === '') return null;
                return (
                  <li
                    key={q.id}
                    className="flex justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3 last:border-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        {FIELD_LABELS[q.key] ?? q.key}
                      </div>
                      <div className="text-slate-800 dark:text-slate-200 break-words">{formatProfileValue(q.key, v)}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => editFieldFromSummary(qi)}
                      className="shrink-0 p-1.5 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 rounded-lg"
                      aria-label={`Edit ${FIELD_LABELS[q.key]}`}
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                        />
                      </svg>
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => void handleDiscoveryComplete()}
              disabled={isLoading}
              className="mt-6 w-full py-3 rounded-xl font-semibold text-white shadow-md transition-opacity disabled:opacity-50"
              style={{ backgroundColor: 'var(--brand-primary, #4f46e5)' }}
            >
              Confirm & Save
            </button>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {!isComplete && !isLoading && !showSummary && (
        <form onSubmit={handleSubmit} className="border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-4 space-y-3">
          {currentQuestion?.options && currentQuestion.options.length > 0 && currentQuestion.id !== 'competitors' && (
            <div className="flex flex-wrap gap-2">
              {currentQuestion.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleChip(opt)}
                  className="px-3 py-1.5 text-xs font-medium rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition-colors"
                >
                  {opt}
                </button>
              ))}
            </div>
          )}
          {currentQuestion?.id === 'competitors' && clientId ? (
            <div className="space-y-3">
              {competitorSuggestLoading && (
                <div className="space-y-2 animate-pulse">
                  <div className="h-12 rounded-xl bg-gradient-to-r from-slate-100 via-slate-50 to-slate-100 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800" />
                  <div className="h-12 rounded-xl bg-gradient-to-r from-slate-100 via-slate-50 to-slate-100 dark:from-slate-800 dark:via-slate-900 dark:to-slate-800" />
                  <p className="text-xs text-slate-500 dark:text-slate-400">Finding competitors in your market…</p>
                </div>
              )}
              {!competitorSuggestLoading && competitorSuggestions.length > 0 && (
                <div className="space-y-2 max-h-[min(60vh,320px)] overflow-y-auto pr-1">
                  {competitorSuggestions.map((it) => (
                    <label
                      key={it.websiteUrl}
                      className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/80 cursor-pointer hover:border-indigo-200 dark:hover:border-indigo-500 transition-colors"
                    >
                      <input
                        type="checkbox"
                        className="mt-1 rounded border-slate-300 dark:border-slate-600 text-indigo-600 dark:bg-slate-800"
                        checked={competitorSelected.has(it.websiteUrl)}
                        onChange={() => {
                          setCompetitorSelected((prev) => {
                            const n = new Set(prev);
                            if (n.has(it.websiteUrl)) n.delete(it.websiteUrl);
                            else n.add(it.websiteUrl);
                            return n;
                          });
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{it.name}</p>
                        <p className="text-xs text-indigo-600 truncate">{it.websiteUrl}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{it.reasoning}</p>
                        <div className="flex gap-1.5 mt-2 flex-wrap">
                          <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                            {it.market}
                          </span>
                          {it.verified && (
                            <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                              Verified
                            </span>
                          )}
                        </div>
                      </div>
                    </label>
                  ))}
                </div>
              )}
              {!competitorSuggestLoading && competitorSuggestions.length === 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {competitorSuggestError ?? 'AI suggestions are unavailable.'} Enter competitor website URLs below.
                </p>
              )}
              <input
                type="text"
                value={competitorManual}
                onChange={(e) => setCompetitorManual(e.target.value)}
                placeholder={competitorSuggestions.length > 0 ? 'Add more URLs (comma-separated)' : 'Enter competitor URLs (comma-separated)'}
                className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
              />
              <button
                type="button"
                onClick={() => {
                  const parts = [...competitorSelected];
                  if (competitorManual.trim()) {
                    parts.push(
                      ...competitorManual
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                    );
                  }
                  const raw = parts.join(', ');
                  if (!raw.trim()) return;
                  void submitAnswer(raw);
                  setCompetitorManual('');
                }}
                disabled={isLoading || ([...competitorSelected].length === 0 && !competitorManual.trim())}
                className="w-full px-6 py-2.5 rounded-lg text-white font-medium transition-colors disabled:opacity-50"
                style={{ backgroundColor: 'var(--brand-primary, #4f46e5)' }}
              >
                {competitorSuggestions.length > 0 ? 'Confirm selection' : 'Continue'}
              </button>
            </div>
          ) : (
            <div className="flex gap-3 items-end">
              {currentQuestion?.multiline ? (
                <textarea
                  ref={textareaRef}
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  placeholder="Type your answer..."
                  rows={2}
                  className="flex-1 px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent resize-none min-h-[44px] max-h-[200px] bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
                  disabled={isLoading}
                />
              ) : (
                <input
                  type="text"
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  placeholder="Type your answer..."
                  className="flex-1 px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-gray-400 dark:placeholder:text-slate-500"
                  disabled={isLoading}
                  autoFocus
                />
              )}
              <button
                type="submit"
                disabled={!userInput.trim() || isLoading}
                className="px-6 py-2 rounded-lg text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                style={{ backgroundColor: 'var(--brand-primary, #4f46e5)' }}
              >
                Send
              </button>
            </div>
          )}
          {previewChips.length > 0 && currentQuestion?.id !== 'competitors' && (
            <div className="flex flex-wrap gap-1.5">
              {previewChips.map((c) => (
                <span
                  key={c}
                  className="inline-flex px-2 py-0.5 text-xs rounded-full bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                >
                  {c}
                </span>
              ))}
            </div>
          )}
          {currentQuestion?.optional && (
            <button
              type="button"
              onClick={handleSkip}
              className="text-sm font-medium text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300"
            >
              Skip →
            </button>
          )}
        </form>
      )}

      {(isComplete || completionStatus) && !showSummary && (
        <div className="border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-4">
          <div className="flex flex-col items-center justify-center gap-3 text-sm text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2">
              {(isLoading || isSavingProgress) && (
                <span className="inline-flex gap-1" aria-label="Processing">
                  <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                </span>
              )}
              <span>
                {redirectCountdown != null && redirectCountdown > 0
                  ? `Redirecting in ${redirectCountdown}s...`
                  : isLoading
                    ? completionStatus === 'saving'
                      ? 'Saving your answers...'
                      : 'Saving...'
                    : isSavingProgress
                      ? 'Saving progress...'
                      : 'Complete'}
              </span>
            </div>
            {clientId && (
              <div className="flex flex-col items-center gap-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">Your answers are saved. You can leave anytime.</p>
                <button
                  type="button"
                  onClick={() => router.push(`/dashboard/${clientId}`)}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-medium hover:bg-indigo-700 transition-colors"
                >
                  {isLoading ? 'Go to client (saving...)' : 'Go to client →'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

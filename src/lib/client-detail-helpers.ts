import type { Section, SubTab, Client, PulseFootprintChannel } from '@/types/client-detail';

export const SECTIONS: { id: Section; label: string; icon: string }[] = [
  { id: 'pulse', label: 'Pulse', icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
  { id: 'strategy', label: 'Strategy', icon: 'M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z' },
  { id: 'studio', label: 'Studio', icon: 'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z' },
  { id: 'channels', label: 'Channels', icon: 'M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1' },
  { id: 'competitors', label: 'Competitors', icon: 'M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4' },
  { id: 'team', label: 'Team', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z' },
  { id: 'reports', label: 'Reports', icon: 'M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z' },
];

export function parseTabQuery(tab: string | null): { section: Section; subTab: SubTab } {
  if (!tab) return { section: 'pulse', subTab: 'overview' };
  const t = tab.toLowerCase();
  if (t === 'competitors' || t === 'competitor-landscape') return { section: 'competitors', subTab: 'competitor-landscape' };
  if (t === 'competitor-crawls') return { section: 'competitors', subTab: 'competitor-crawls' };
  if (t === 'channels' || t === 'connections') return { section: 'channels', subTab: 'connections' };
  if (t === 'campaigns') return { section: 'channels', subTab: 'campaigns' };
  if (t === 'campaign-planner' || t === 'planner') return { section: 'channels', subTab: 'campaign-planner' };
  if (t === 'analytics') return { section: 'channels', subTab: 'analytics' };
  if (t === 'trends') return { section: 'channels', subTab: 'trends' };
  if (t === 'strategy') return { section: 'strategy', subTab: 'plan' };
  if (t === 'plan' || t === 'voice' || t === 'intel') return { section: 'strategy', subTab: t };
  if (t === 'studio' || t === 'content' || t === 'calendar') return { section: 'studio', subTab: 'content' };
  if (t === 'creatives') return { section: 'studio', subTab: 'creatives' };
  if (t === 'brand-vault' || t === 'brandvault') return { section: 'studio', subTab: 'brand-vault' };
  if (t === 'ab-tests' || t === 'abtests' || t === 'ab') return { section: 'studio', subTab: 'ab-tests' };
  if (t === 'swipe' || t === 'ai-swipe' || t === 'swiping') return { section: 'studio', subTab: 'swipe' };
  if (t === 'outbox' || t === 'publish') return { section: 'studio', subTab: 'outbox' };
  if (t === 'team' || t === 'stakeholders') return { section: 'team', subTab: 'stakeholders' };
  if (t === 'reports' || t === 'export') return { section: 'reports', subTab: 'overview' };
  if (t === 'analysis') return { section: 'competitors', subTab: 'competitor-crawls' };
  if (t === 'pulse') return { section: 'pulse', subTab: 'overview' };
  if (t === 'overview') return { section: 'pulse', subTab: 'overview' };
  return { section: 'pulse', subTab: 'overview' };
}

export function fmtFollowers(count: number | null | undefined): string {
  if (count == null || count <= 0) return '';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return count.toLocaleString();
}

export function groupPulseFootprintChannels(channels: PulseFootprintChannel[]) {
  const free = channels.filter((c) => c.provider === 'free');
  const google = channels.filter((c) => c.provider === 'serper');
  const newsapi = channels.filter((c) => c.provider === 'newsapi');
  const youtube = channels.filter((c) => c.provider === 'youtube_data');
  const other = channels.filter((c) => !c.provider);
  return { free, google, newsapi, youtube, other };
}

import type { Section, SubTab } from '@/types/client-detail';
import { parseTabQuery } from '@/lib/client-detail-helpers';

/** Valid sub-tabs for each workspace section. Used to reject unknown path segments. */
const VALID_SUBTABS: Record<Section, ReadonlySet<string>> = {
  pulse: new Set(['overview']),
  strategy: new Set(['plan', 'voice', 'intel']),
  studio: new Set(['content', 'outbox', 'creatives', 'brand-vault', 'swipe', 'ab-tests']),
  channels: new Set(['connections', 'campaigns', 'campaign-planner', 'analytics', 'trends']),
  competitors: new Set(['competitor-landscape', 'competitor-crawls']),
  team: new Set(['stakeholders']),
  reports: new Set(['overview']),
};

/** Default sub-tab when entering a section without a sub-segment. */
export function defaultSubTabForSection(section: Section): SubTab {
  switch (section) {
    case 'pulse':
      return 'overview';
    case 'strategy':
      return 'plan';
    case 'studio':
      return 'content';
    case 'channels':
      return 'connections';
    case 'competitors':
      return 'competitor-landscape';
    case 'team':
      return 'stakeholders';
    case 'reports':
      return 'overview';
    default:
      return 'overview';
  }
}

/** Path segment for a sub-tab within a section (omit when equal to section default). */
export function subTabPathSegment(section: Section, subTab: SubTab): string | null {
  const def = defaultSubTabForSection(section);
  if (subTab === def || subTab === 'overview') {
    if (section === 'pulse') return null;
    if (section === 'channels' && subTab === 'connections') return null;
    if (section === 'strategy' && subTab === 'plan') return null;
    if (section === 'studio' && subTab === 'content') return null;
    if (section === 'competitors' && subTab === 'competitor-landscape') return null;
  }
  return subTab;
}

/** Build canonical workspace path: /dashboard/[clientId]/[section]/[subTab?] */
export function brandWorkspacePath(
  clientId: string,
  section: Section,
  subTab?: SubTab,
): string {
  // Validate the subTab — fall back to the section default if unknown.
  const resolved = subTab && VALID_SUBTABS[section].has(subTab)
    ? subTab
    : defaultSubTabForSection(section);
  const sub = subTabPathSegment(section, resolved);
  const base = `/dashboard/${encodeURIComponent(clientId)}/${section}`;
  return sub ? `${base}/${encodeURIComponent(sub)}` : base;
}

/** Parse /dashboard/:clientId/... workspace segments (after clientId). */
export function parseWorkspaceSegments(workspace: string[] | undefined): {
  section: Section;
  subTab: SubTab;
} {
  if (!workspace || workspace.length === 0) {
    return { section: 'pulse', subTab: 'overview' };
  }
  const [first, second] = workspace;
  const sectionIds: Section[] = [
    'pulse',
    'strategy',
    'studio',
    'channels',
    'competitors',
    'team',
    'reports',
  ];
  if (sectionIds.includes(first as Section)) {
    const section = first as Section;
    if (second) {
      // Validate second segment against the section's known sub-tabs first.
      if (VALID_SUBTABS[section].has(second)) {
        return { section, subTab: second };
      }
      // Fall back to legacy ?tab= parsing (e.g. old slug aliases).
      const fromLegacy = parseTabQuery(second);
      if (fromLegacy.section === section) {
        return { section, subTab: fromLegacy.subTab };
      }
      // Unknown segment — default sub-tab for the section (don't crash).
      return { section, subTab: defaultSubTabForSection(section) };
    }
    return { section, subTab: defaultSubTabForSection(section) };
  }
  // Legacy: first segment was old ?tab= value (e.g. /dashboard/id/studio)
  return parseTabQuery(first);
}

/** Map legacy ?tab= query values to a canonical workspace path. */
export function legacyTabToWorkspacePath(clientId: string, tab: string | null): string | null {
  if (!tab) return null;
  const { section, subTab } = parseTabQuery(tab);
  return brandWorkspacePath(clientId, section, subTab);
}

/** Highlight query preserved when linking to studio content. */
export function brandStudioContentPath(clientId: string, highlight?: string): string {
  const base = brandWorkspacePath(clientId, 'studio', 'content');
  if (!highlight) return base;
  return `${base}?highlight=${encodeURIComponent(highlight)}`;
}

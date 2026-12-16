'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';
import { SafeImg } from '@/components/ui/SafeImg';

import type { UpgradeFeatureConfig } from '@/components/ui/upgrade-drawer-context';

export interface NavItem {
  href: string;
  label: string;
  icon?: string;
  iconPath?: string;
  dataTour?: string;
  matchPrefix?: boolean;
  fullPage?: boolean;
  locked?: boolean;
  /** Shown in the upgrade drawer when the user taps a locked nav item */
  lockedFeature?: UpgradeFeatureConfig;
  /** Unread / notification count (e.g. Social Inbox) */
  badgeCount?: number;
  /** Native tooltip describing what this nav item does */
  tooltip?: string;
  /** Custom active predicate — takes priority over matchPrefix and the /dashboard special case */
  matchFn?: (pathname: string) => boolean;
  /** Runs instead of navigation. Used when the destination depends on a choice, such as picking a brand. */
  onSelect?: () => void;
}

const NAV_COLLAPSED_STORAGE_KEY = "sabuji_nav_collapsed";

function readNavCollapsedFromStorage(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(NAV_COLLAPSED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, boolean>)
      : {};
  } catch {
    return {};
  }
}

export interface NavGroup {
  label: string;
  collapsible?: boolean;
  items: NavItem[];
}

interface UserInfo {
  name?: string | null;
  email?: string | null;
}

interface SidebarProps {
  groups: NavGroup[];
  topSlot?: React.ReactNode;
  bottomSlot?: React.ReactNode;
  headerRight?: React.ReactNode;
  brandHref?: string;
  brandLabel?: string;
  brandSub?: string;
  brandLogo?: string | null;
  user?: UserInfo | null;
  mobileBottomBar?: NavItem[];
  /** Opens upgrade UI for locked items that include `lockedFeature` */
  onLockedItemClick?: (config: UpgradeFeatureConfig) => void;
}

export function Sidebar({
  groups,
  topSlot,
  bottomSlot,
  headerRight,
  brandHref = '/dashboard/clients',
  brandLabel = 'Your workspace',
  brandSub,
  brandLogo,
  user,
  mobileBottomBar,
  onLockedItemClick,
}: SidebarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>(readNavCollapsedFromStorage);

  const isActive = useCallback(
    (href: string, matchPrefix?: boolean, matchFn?: (p: string) => boolean) => {
      if (matchFn) return matchFn(pathname);
      if (matchPrefix) return pathname.startsWith(href);
      if (href === '/dashboard') {
        return pathname === '/dashboard';
      }
      return pathname === href;
    },
    [pathname]
  );

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleGroup = (label: string) => {
    setCollapsed((prev) => {
      const isCollapsed = Object.prototype.hasOwnProperty.call(prev, label) ? prev[label as keyof typeof prev] : false;
      const next = { ...prev, [label]: !isCollapsed };
      try {
        localStorage.setItem(NAV_COLLAPSED_STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore quota / private mode */
      }
      return next;
    });
  };

  const itemTitle = (item: NavItem, locked: boolean, lockedClickable: boolean) => {
    if (locked && lockedClickable) return "Upgrade to unlock";
    if (locked) return "Available on a higher plan";
    return item.tooltip ?? item.label;
  };

  const renderItem = (item: NavItem) => {
    const active = isActive(item.href, item.matchPrefix, item.matchFn);
    const locked = item.locked === true;
    const lockedClickable = locked && item.lockedFeature && onLockedItemClick;
    const baseClass = `font-brand flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all w-full text-left ${
      locked && !lockedClickable
        ? 'text-slate-500 dark:text-slate-500 opacity-80 cursor-not-allowed'
        : locked && lockedClickable
          ? 'text-slate-600 dark:text-slate-300 cursor-pointer hover:bg-indigo-50/50 dark:hover:bg-slate-800/80'
          : active
            ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-200 shadow-sm ring-1 ring-indigo-100 dark:ring-indigo-800'
            : 'text-indigo-900/70 dark:text-slate-300 hover:bg-indigo-50/50 dark:hover:bg-slate-800/80 hover:text-indigo-700 dark:hover:text-white'
    }`;
    const iconEl = (
      <span className="text-base w-5 text-center shrink-0">
        {item.iconPath ? (
          <svg className="w-4 h-4 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d={item.iconPath} />
          </svg>
        ) : (
          item.icon
        )}
      </span>
    );
    const labelEl = (
      <span className="flex items-center gap-1.5 min-w-0 flex-1">
        <span className="truncate">{item.label}</span>
        {locked && (
          <svg className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        )}
        {item.badgeCount != null && item.badgeCount > 0 ? (
          <span className="ml-auto shrink-0 text-[10px] font-bold bg-rose-500 text-white rounded-full min-w-[1.25rem] h-5 px-1 flex items-center justify-center">
            {item.badgeCount > 99 ? "99+" : item.badgeCount}
          </span>
        ) : null}
      </span>
    );
    if (item.onSelect) {
      return (
        <button
          key={item.href}
          type="button"
          data-tour={item.dataTour}
          className={baseClass}
          title={itemTitle(item, false, false)}
          onClick={item.onSelect}
        >
          {iconEl}
          {labelEl}
        </button>
      );
    }
    if (locked && lockedClickable && item.lockedFeature) {
      return (
        <button
          key={item.href}
          type="button"
          data-tour={item.dataTour}
          className={baseClass}
          title={itemTitle(item, true, true)}
          aria-label={`${item.label}: upgrade to unlock`}
          onClick={() => onLockedItemClick(item.lockedFeature!)}
        >
          {iconEl}
          {labelEl}
        </button>
      );
    }
    if (locked) {
      return (
        <button
          key={item.href}
          type="button"
          data-tour={item.dataTour}
          className={baseClass}
          title={itemTitle(item, true, false)}
          aria-label={`${item.label}: upgrade required`}
          aria-disabled="true"
          disabled
        >
          {iconEl}
          {labelEl}
        </button>
      );
    }
    return item.fullPage ? (
      <a
        key={item.href}
        href={item.href}
        data-tour={item.dataTour}
        className={baseClass}
        title={itemTitle(item, false, false)}
        aria-current={active ? 'page' : undefined}
      >
        {iconEl}
        {labelEl}
      </a>
    ) : (
      <Link
        key={item.href}
        href={item.href}
        data-tour={item.dataTour}
        className={baseClass}
        title={itemTitle(item, false, false)}
        aria-current={active ? 'page' : undefined}
      >
        {iconEl}
        {labelEl}
      </Link>
    );
  };

  const nav = (
    <>
      <div className="shrink-0 px-4 py-4 border-b border-slate-200/80 dark:border-slate-700 bg-gradient-to-br from-indigo-50/60 via-white to-violet-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900">
        <div className="flex items-center justify-between gap-2">
          <Link href={brandHref} className="flex items-center gap-2.5 min-w-0">
            <SafeImg
              src={brandLogo ?? undefined}
              alt={brandLabel}
              className={
                brandLogo
                  ? 'h-9 w-auto max-w-[120px] object-contain'
                  : 'h-9 w-9 rounded-xl shadow-sm'
              }
            />
            <div className="leading-tight min-w-0">
              <span className="text-base font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent block font-brand truncate">{brandLabel}</span>
              {brandSub && <span className="text-[10px] text-slate-400 dark:text-slate-500">{brandSub}</span>}
            </div>
          </Link>
          {headerRight}
        </div>
      </div>

      <nav
        className="flex-1 min-h-0 p-3 space-y-1 overflow-y-auto overflow-x-hidden overscroll-contain [scrollbar-gutter:stable]"
        role="navigation"
        aria-label="Main navigation"
      >
        {topSlot}
        {groups.map((group) => {
          const isCollapsed = group.collapsible && collapsed[group.label];
          const hasActiveChild = group.items.some(i => isActive(i.href, i.matchPrefix, i.matchFn));
          const groupPanelId = `nav-group-${group.label.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}`;

          return (
            <div key={group.label} className="mb-1">
              {group.collapsible ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.label)}
                  aria-expanded={!isCollapsed}
                  aria-controls={groupPanelId}
                  id={`${groupPanelId}-toggle`}
                  className="font-brand flex items-center justify-between w-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    {group.label}
                    {isCollapsed && hasActiveChild && (
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                    )}
                  </span>
                  <svg className={`w-3 h-3 transition-transform ${isCollapsed ? '-rotate-90' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
              ) : (
                <div className="font-brand px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
                  {group.label}
                </div>
              )}
              {!isCollapsed && (
                <div id={group.collapsible ? groupPanelId : undefined} className="space-y-0.5" role={group.collapsible ? 'group' : undefined}>
                  {group.items.map(renderItem)}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="mt-auto shrink-0 p-3 border-t border-slate-200 dark:border-slate-700 space-y-1">
        {user && (
          <div className="flex items-center gap-2.5 px-3 py-2 mb-1">
            <span className="flex items-center justify-center h-8 w-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white text-xs font-bold shrink-0 uppercase shadow-sm">
              {(user.name ?? user.email ?? '?').charAt(0)}
            </span>
            <div className="min-w-0">
              {user.name && <p className="text-sm font-semibold text-indigo-900/80 dark:text-slate-100 truncate">{user.name}</p>}
              {user.email && <p className="text-[11px] text-indigo-400 dark:text-slate-400 truncate">{user.email}</p>}
            </div>
          </div>
        )}
        {bottomSlot}
      </div>
    </>
  );

  return (
    <>
      {/* Mobile topbar */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-4 py-3">
        <Link href={brandHref} className="flex items-center gap-2">
          <SafeImg
            src={brandLogo ?? undefined}
            alt={brandLabel}
            className={
              brandLogo ? 'h-7 w-auto max-w-[100px] object-contain' : 'h-7 w-7 rounded-lg shadow-sm'
            }
          />
          <span className="text-sm font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">{brandLabel}</span>
        </Link>
        <div className="flex items-center gap-2">
          {headerRight}
          <button
          onClick={() => setOpen(!open)}
          className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-slate-700 dark:text-slate-200"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
        </div>
      </div>

      {/* Mobile overlay */}
      {open && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/30 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Mobile drawer */}
      <aside
        className={`md:hidden fixed top-0 left-0 bottom-0 z-50 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transform transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {nav}
      </aside>

      {/* Mobile bottom tab bar */}
      {mobileBottomBar && mobileBottomBar.length > 0 && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-1 py-1.5 safe-area-bottom">
          {mobileBottomBar.map((item) => {
            const active = isActive(item.href, item.matchPrefix, item.matchFn);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.tooltip ?? item.label}
                className={`font-brand relative flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg text-[10px] font-medium transition-colors min-w-0 ${
                  active ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-300'
                }`}
              >
                {item.iconPath && (
                  <span className="relative">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={active ? 2 : 1.5}>
                      <path strokeLinecap="round" strokeLinejoin="round" d={item.iconPath} />
                    </svg>
                    {item.badgeCount != null && item.badgeCount > 0 ? (
                      <span className="absolute -top-1 -right-1 text-[8px] font-bold bg-rose-500 text-white rounded-full min-w-[0.9rem] h-3.5 px-0.5 flex items-center justify-center">
                        {item.badgeCount > 99 ? "99+" : item.badgeCount}
                      </span>
                    ) : null}
                  </span>
                )}
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      )}

      {/* Desktop sidebar: fill the layout column so the nav scrolls and Sign out stays at the bottom */}
      <aside className="hidden md:flex w-60 h-full min-h-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex-col shrink-0 overflow-hidden">
        {nav}
      </aside>
    </>
  );
}

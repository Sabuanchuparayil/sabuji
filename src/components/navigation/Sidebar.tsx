'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';
import { SafeImg } from '@/components/ui/SafeImg';

interface NavItem {
  href: string;
  label: string;
  icon?: string;
  iconPath?: string;
  dataTour?: string;
  matchPrefix?: boolean;
  /** Use full page nav (avoids RSC fetch cookie issues when crossing admin/dashboard) */
  fullPage?: boolean;
  /** Plan-locked: visible but non-clickable with lock icon */
  locked?: boolean;
}

interface UserInfo {
  name?: string | null;
  email?: string | null;
}

interface SidebarProps {
  items: NavItem[];
  topSlot?: React.ReactNode;
  bottomSlot?: React.ReactNode;
  headerRight?: React.ReactNode;
  brandHref?: string;
  brandLabel?: string;
  brandSub?: string;
  brandLogo?: string | null;
  user?: UserInfo | null;
}

export function Sidebar({
  items,
  topSlot,
  bottomSlot,
  headerRight,
  brandHref = '/dashboard/clients',
  brandLabel = 'Your workspace',
  brandSub,
  brandLogo,
  user,
}: SidebarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = useCallback(
    (href: string, matchPrefix?: boolean) => {
      if (matchPrefix) return pathname.startsWith(href);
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

  const nav = (
    <>
      <div className="px-4 py-4 border-b border-slate-200/80 bg-gradient-to-br from-indigo-50/60 via-white to-violet-50/40">
        <div className="flex items-center justify-between gap-2">
          <Link href={brandHref} prefetch={false} className="flex items-center gap-2.5 min-w-0">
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
              {brandSub && <span className="text-[10px] text-slate-400">{brandSub}</span>}
            </div>
          </Link>
          {headerRight}
        </div>
      </div>

      <nav className="flex-1 min-h-0 p-3 space-y-0.5 overflow-y-auto" role="navigation" aria-label="Main navigation">
        {topSlot}
        {items.map((item) => {
          const active = isActive(item.href, item.matchPrefix);
          const locked = item.locked === true;
          const baseClass = `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
            locked
              ? 'text-slate-400 opacity-60 cursor-not-allowed pointer-events-none'
              : active
                ? 'bg-indigo-50 text-indigo-700 shadow-sm ring-1 ring-indigo-100'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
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
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="truncate">{item.label}</span>
              {locked && (
                <svg className="w-3.5 h-3.5 shrink-0 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              )}
            </span>
          );
          if (locked) {
            return (
              <span
                key={item.href}
                data-tour={item.dataTour}
                className={baseClass}
                title="Available on a higher plan"
                role="presentation"
              >
                {iconEl}
                {labelEl}
              </span>
            );
          }
          return item.fullPage ? (
            <a
              key={item.href}
              href={item.href}
              data-tour={item.dataTour}
              className={baseClass}
              aria-current={active ? 'page' : undefined}
            >
              {iconEl}
              {labelEl}
            </a>
          ) : (
            <Link
              key={item.href}
              href={item.href}
              prefetch={false}
              data-tour={item.dataTour}
              className={baseClass}
              aria-current={active ? 'page' : undefined}
            >
              {iconEl}
              {labelEl}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 space-y-1">
        {user && (
          <div className="flex items-center gap-2.5 px-3 py-2 mb-1">
            <span className="flex items-center justify-center h-8 w-8 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 text-white text-xs font-bold shrink-0 uppercase shadow-sm">
              {(user.name ?? user.email ?? '?').charAt(0)}
            </span>
            <div className="min-w-0">
              {user.name && <p className="text-sm font-semibold text-slate-800 truncate">{user.name}</p>}
              {user.email && <p className="text-[11px] text-slate-400 truncate">{user.email}</p>}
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
      <div className="md:hidden fixed top-0 left-0 right-0 z-40 bg-white border-b border-slate-200 flex items-center justify-between px-4 py-3">
        <Link href={brandHref} prefetch={false} className="flex items-center gap-2">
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
          className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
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
        className={`md:hidden fixed top-0 left-0 bottom-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transform transition-transform duration-200 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {nav}
      </aside>

      {/* Desktop sidebar - h-screen + overflow-hidden so bottom slot stays visible */}
      <aside className="hidden md:flex w-60 h-screen bg-white border-r border-slate-200 flex-col shrink-0 overflow-hidden">
        {nav}
      </aside>
    </>
  );
}

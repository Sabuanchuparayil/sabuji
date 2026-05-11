'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { notify } from '@/lib/notify';
import { useDashboardFetch } from '@/app/dashboard/DashboardTokenProvider';
import type { Client, MetricRow, ReportSchedule, RoiNarrative, RoiSummary } from './types';

export function useAnalyticsPageData(clientId: string) {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;
  const apiFetch = useDashboardFetch();
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);
  const [periodDays, setPeriodDays] = useState<number>(30);
  const [roiSummary, setRoiSummary] = useState<RoiSummary | null>(null);
  const [roiSummaryError, setRoiSummaryError] = useState<string | null>(null);
  const [roiSummaryLoading, setRoiSummaryLoading] = useState(false);
  const [narrativeLoading, setNarrativeLoading] = useState(false);
  const [narrative, setNarrative] = useState<RoiNarrative | null>(null);
  const [narrativeGeneratedAt, setNarrativeGeneratedAt] = useState<string | null>(null);
  const [reportSchedule, setReportSchedule] = useState<ReportSchedule>(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [htmlReportLoading, setHtmlReportLoading] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    frequency: 'weekly' as 'weekly' | 'monthly',
    recipients: '',
    dayOfWeek: 1,
  });

  const loadRoiSummary = useCallback(async () => {
    if (!clientId) return;
    setRoiSummaryLoading(true);
    setRoiSummaryError(null);
    try {
      const roiDays = periodDays <= 0 ? 3650 : periodDays;
      const res = await apiFetch(`/api/clients/${clientId}/roi/summary?days=${roiDays}`);
      if (res.status === 403) {
        setRoiSummary(null);
        setRoiSummaryError('ROI summaries are available to agency accounts only.');
        return;
      }
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setRoiSummary(null);
        setRoiSummaryError(typeof d?.error === 'string' ? d.error : 'Could not load ROI summary.');
        return;
      }
      const data = (await res.json()) as RoiSummary;
      setRoiSummary({
        ...data,
        channelBreakdown: Array.isArray(data.channelBreakdown) ? data.channelBreakdown : [],
      });
    } catch {
      setRoiSummaryError('Network error loading ROI summary.');
    } finally {
      setRoiSummaryLoading(false);
    }
  }, [apiFetch, clientId, periodDays]);

  const loadSchedule = useCallback(async () => {
    if (!clientId) return;
    try {
      const res = await apiFetch(`/api/clients/${clientId}/reports/schedule`);
      if (res.status === 403) return;
      if (!res.ok) return;
      const data = await res.json();
      setReportSchedule(data.schedule ?? null);
    } catch {
      /* ignore */
    }
  }, [apiFetch, clientId]);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const res = await apiFetch(`/api/clients/${clientId}`);
        if (res.status === 401) {
          routerRef.current.push('/auth/login');
          return;
        }
        if (!res.ok) {
          notify.error(`Failed to load analytics data (${res.status})`);
          return;
        }
        const data = (await res.json()) as Client;
        if (cancelled) return;
        setClient(data);
        const mRes = await apiFetch(`/api/clients/${clientId}/metrics`);
        if (cancelled || !mRes.ok) return;
        const raw = await mRes.json();
        if (cancelled || !Array.isArray(raw)) return;
        const metrics = raw.filter((m: Record<string, unknown>) => m.date != null).map((m: Record<string, unknown>) => ({
          ...m,
          date: typeof m.date === "string" ? m.date : new Date(m.date as number | string).toISOString(),
        })) as MetricRow[];
        setClient((prev) => (prev ? { ...prev, performanceMetrics: metrics } : null));
      } catch (err) {
        notify.error('Network error loading analytics');
        console.error('[Analytics] client fetch error:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clientId, apiFetch]);

  useEffect(() => {
    void loadRoiSummary();
  }, [loadRoiSummary]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  const reportQueryParams = useCallback(() => {
    const end = new Date();
    const start =
      periodDays <= 0        ? new Date('2000-01-01T00:00:00.000Z')
        : new Date(end.getTime() - periodDays * 86_400_000);
    return new URLSearchParams({
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      includeNarrative: 'true',
    }).toString();
  }, [periodDays]);

  const handleGenerateNarrative = useCallback(async () => {
    if (!clientId) return;
    setNarrativeLoading(true);
    setNarrative(null);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/roi/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ days: periodDays <= 0 ? 3650 : periodDays }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.status === 401) {
        routerRef.current.push('/auth/login');
        return;
      }
      if (res.status === 403) {
        notify.error('AI ROI narrative requires agency access.');
        return;
      }
      if (!res.ok) {
        notify.error(typeof d?.error === 'string' ? d.error : 'Could not generate narrative.');
        return;
      }
      setNarrative(d.narrative as RoiNarrative);
      setNarrativeGeneratedAt(typeof d.generatedAt === 'string' ? d.generatedAt : new Date().toISOString());
      notify.success('ROI narrative generated');
    } catch {
      notify.error('Network error');
    } finally {
      setNarrativeLoading(false);
    }
  }, [apiFetch, clientId, periodDays]);

  const openHtmlReport = useCallback(async () => {
    if (!clientId) return;
    setHtmlReportLoading(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/reports/generate?${reportQueryParams()}`);
      const body = await res.text();
      if (res.status === 401) {
        routerRef.current.push('/auth/login');
        return;
      }
      if (res.status === 403) {
        notify.error('HTML reports require agency access.');
        return;
      }
      if (!res.ok) {
        let msg = 'Could not generate HTML report';
        try {
          const j = JSON.parse(body) as { error?: string };
          if (typeof j?.error === 'string') msg = j.error;
        } catch {
          /* not JSON */
        }
        notify.error(msg);
        return;
      }
      const blob = new Blob([body], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const win = window.open(url, '_blank', 'noopener,noreferrer');
      if (!win) {
        URL.revokeObjectURL(url);
        notify.error('Popup blocked. Allow popups for this site to view the report.');
        return;
      }
      setTimeout(() => URL.revokeObjectURL(url), 120_000);
    } catch {
      notify.error('Network error');
    } finally {
      setHtmlReportLoading(false);
    }
  }, [apiFetch, clientId, reportQueryParams]);

  const downloadJsonReport = useCallback(async () => {
    if (!clientId) return;
    try {
      const res = await apiFetch(`/api/clients/${clientId}/reports/data?${reportQueryParams()}`);
      if (!res.ok) {
        notify.error('Could not export report data');
        return;
      }
      const json = await res.json();
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `report-${client?.businessName?.replace(/\s+/g, '-') ?? clientId}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify.success('Report downloaded');
    } catch {
      notify.error('Export failed');
    }
  }, [apiFetch, clientId, client?.businessName, reportQueryParams]);

  const saveSchedule = useCallback(async () => {
    if (!clientId) return;
    const emails = scheduleForm.recipients
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (emails.length === 0) {
      notify.error('Add at least one email address');
      return;
    }
    setScheduleLoading(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/reports/schedule`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          frequency: scheduleForm.frequency,
          recipients: emails,
          dayOfWeek: scheduleForm.frequency === 'weekly' ? scheduleForm.dayOfWeek : undefined,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.status === 403) {
        notify.error('Only agency editors can schedule reports.');
        return;
      }
      if (!res.ok) {
        notify.error(typeof d?.error === 'string' ? d.error : 'Could not save schedule');
        return;
      }
      setReportSchedule(d.schedule ?? null);
      notify.success('Report schedule saved');
    } catch {
      notify.error('Network error');
    } finally {
      setScheduleLoading(false);
    }
  }, [apiFetch, clientId, scheduleForm]);

  const clearSchedule = useCallback(async () => {
    if (!clientId) return;
    setScheduleLoading(true);
    try {
      const res = await apiFetch(`/api/clients/${clientId}/reports/schedule`, { method: 'DELETE' });
      if (res.ok) {
        setReportSchedule(null);
        notify.success('Schedule removed');
      } else {
        notify.error('Could not remove schedule');
      }
    } catch {
      notify.error('Network error');
    } finally {
      setScheduleLoading(false);
    }
  }, [apiFetch, clientId]);

  return {
    loading,
    client,
    periodDays,
    setPeriodDays,
    roiSummary,
    roiSummaryError,
    roiSummaryLoading,
    narrative,
    narrativeGeneratedAt,
    narrativeLoading,
    handleGenerateNarrative,
    reportSchedule,
    scheduleLoading,
    scheduleForm,
    setScheduleForm,
    saveSchedule,
    clearSchedule,
    htmlReportLoading,
    openHtmlReport,
    downloadJsonReport,
    buildReportQueryString: reportQueryParams,
  };
}

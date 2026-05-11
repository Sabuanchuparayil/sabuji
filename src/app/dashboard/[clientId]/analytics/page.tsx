'use client';

import { useParams } from 'next/navigation';
import { AnalyticsPageHeader } from './AnalyticsPageHeader';
import { PredictionsSection } from './PredictionsSection';
import { ReportScheduleSection } from './ReportScheduleSection';
import { ReportsExportSection } from './ReportsExportSection';
import { RoiNarrativeSection } from './RoiNarrativeSection';
import { RoiSummarySection } from './RoiSummarySection';
import { StoredMetricsSection } from './StoredMetricsSection';
import { AnalyticsInsightSections } from './AnalyticsInsightSections';
import { useAnalyticsPageData } from './useAnalyticsPageData';

export default function AnalyticsPage() {
  const params = useParams();
  const clientId = params.clientId as string;
  const {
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
    buildReportQueryString,
  } = useAnalyticsPageData(clientId);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-lg text-slate-600 dark:text-slate-400">Loading…</div>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <p className="text-slate-600 dark:text-slate-400">Brand not found.</p>
      </div>
    );
  }

  const metrics = client.performanceMetrics || [];
  const predictions = client.marketingStrategy?.predictions ?? [];

  return (
    <div className="min-h-screen bg-dashboard-gradient p-6">
      <div className="max-w-7xl mx-auto space-y-8">
        <AnalyticsPageHeader
          clientId={clientId}
          businessName={client.businessName}
          periodDays={periodDays}
          onPeriodChange={setPeriodDays}
        />

        <RoiSummarySection
          roiSummary={roiSummary}
          roiSummaryError={roiSummaryError}
          roiSummaryLoading={roiSummaryLoading}
        />

        <RoiNarrativeSection
          narrative={narrative}
          narrativeGeneratedAt={narrativeGeneratedAt}
          narrativeLoading={narrativeLoading}
          roiSummaryError={roiSummaryError}
          onGenerate={() => void handleGenerateNarrative()}
        />

        <ReportsExportSection
          htmlReportLoading={htmlReportLoading}
          roiSummaryError={roiSummaryError}
          onOpenHtml={() => void openHtmlReport()}
          onDownloadJson={() => void downloadJsonReport()}
          brandedReportHref={`/api/clients/${encodeURIComponent(clientId)}/reports/white-label?${buildReportQueryString()}`}
        />

        <ReportScheduleSection
          reportSchedule={reportSchedule}
          scheduleLoading={scheduleLoading}
          scheduleForm={scheduleForm}
          setScheduleForm={setScheduleForm}
          onSave={() => void saveSchedule()}
          onClear={() => void clearSchedule()}
        />

        <StoredMetricsSection metrics={metrics} clientId={clientId} periodDays={periodDays} />

        <AnalyticsInsightSections metrics={metrics} clientId={clientId} periodDays={periodDays} />

        <PredictionsSection predictions={predictions} />
      </div>
    </div>
  );
}

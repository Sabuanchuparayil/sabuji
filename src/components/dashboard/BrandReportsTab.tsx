'use client';

import Link from 'next/link';
import { brandWorkspacePath } from '@/lib/client-workspace-routes';
import { useAnalyticsPageData } from '@/app/dashboard/[clientId]/analytics/useAnalyticsPageData';
import { ReportsExportSection } from '@/app/dashboard/[clientId]/analytics/ReportsExportSection';

/** Reports peer tab — reuses analytics export helpers */
export function BrandReportsTab({ clientId }: { clientId: string }) {
  const {
    roiSummaryError,
    htmlReportLoading,
    openHtmlReport,
    downloadJsonReport,
    buildReportQueryString,
  } = useAnalyticsPageData(clientId);

  const brandedHref =
    `/api/clients/${encodeURIComponent(clientId)}/reports/white-label?${buildReportQueryString()}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Reports</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">Exports honor the analytics date range picker on the Analytics page.</p>
        </div>
        <Link
          href={brandWorkspacePath(clientId, 'channels', 'analytics')}
          className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          Full analytics →
        </Link>
      </div>
      <ReportsExportSection
        htmlReportLoading={htmlReportLoading}
        roiSummaryError={roiSummaryError}
        onOpenHtml={() => void openHtmlReport()}
        onDownloadJson={() => void downloadJsonReport()}
        brandedReportHref={brandedHref}
      />
    </div>
  );
}

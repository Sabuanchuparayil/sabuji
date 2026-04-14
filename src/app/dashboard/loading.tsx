export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-dashboard-gradient p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6 animate-pulse">
        <div className="h-9 bg-slate-200/80 dark:bg-slate-700/80 rounded-lg w-48" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-3">
            <div className="h-40 bg-white/60 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/80" />
            <div className="h-32 bg-white/60 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/80" />
            <div className="h-48 bg-white/60 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/80" />
          </div>
          <div className="space-y-3">
            <div className="h-28 bg-white/60 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/80" />
            <div className="h-36 bg-white/60 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-700/80" />
          </div>
        </div>
      </div>
    </div>
  );
}

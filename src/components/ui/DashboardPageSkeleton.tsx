export function DashboardPageSkeleton({ label }: { label?: string }) {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 animate-pulse">
      <div className="h-5 w-48 bg-slate-200 dark:bg-slate-700 rounded mb-3" />
      <div className="h-8 w-64 bg-slate-200 dark:bg-slate-700 rounded mb-2" />
      <div className="h-4 w-40 bg-slate-100 dark:bg-slate-800 rounded mb-8" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {[1, 2, 3].map((i) => (
          <div key={i} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-sm">
            <div className="h-4 w-24 bg-slate-100 dark:bg-slate-800 rounded mb-3" />
            <div className="h-8 w-16 bg-slate-200 dark:bg-slate-700 rounded mb-2" />
            <div className="h-2 w-full bg-slate-100 dark:bg-slate-800 rounded" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
        <div className="h-1 w-full bg-gradient-to-r from-slate-200 via-slate-300 to-slate-200 dark:from-slate-700 dark:via-slate-600 dark:to-slate-700" />
        <div className="p-6 space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="h-10 w-10 bg-slate-100 dark:bg-slate-800 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/4 bg-slate-100 dark:bg-slate-800 rounded" />
                <div className="h-3 w-1/2 bg-slate-50 dark:bg-slate-950 rounded" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {label && (
        <p className="text-center text-sm text-slate-400 dark:text-slate-500 mt-8">{label}</p>
      )}
    </div>
  );
}

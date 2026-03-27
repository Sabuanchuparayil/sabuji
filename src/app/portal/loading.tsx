export default function PortalLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-slate-400">
        <div className="w-8 h-8 border-2 border-violet-300 border-t-transparent rounded-full animate-spin" />
        <span className="text-sm font-medium">Loading portal...</span>
      </div>
    </div>
  );
}

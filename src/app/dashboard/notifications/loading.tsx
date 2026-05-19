export default function NotificationsLoading() {
  return (
    <div className="p-8 flex items-center justify-center min-h-[40vh]">
      <div className="flex items-center gap-3 text-slate-500">
        <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
        <span className="text-sm">Loading notifications...</span>
      </div>
    </div>
  );
}

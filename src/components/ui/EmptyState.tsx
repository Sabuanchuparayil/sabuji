interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  /** Omit outer card — use inside an existing panel */
  embedded?: boolean;
  className?: string;
  action?: {
    label: string;
    href?: string;
    onClick?: () => void;
  };
}

export function EmptyState({ icon, title, description, embedded, className, action }: EmptyStateProps) {
  const shell = embedded
    ? `text-center py-8 px-2 ${className ?? ""}`
    : `bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-12 text-center ${className ?? ""}`;
  return (
    <div className={shell.trim()}>
      {icon && (
        <div className="w-16 h-16 bg-indigo-50 dark:bg-indigo-950/50 rounded-2xl flex items-center justify-center mx-auto mb-4 text-indigo-400 dark:text-indigo-400">
          {icon}
        </div>
      )}
      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">{title}</h3>
      {description && <p className="text-sm text-[var(--text-secondary)] mb-6 max-w-md mx-auto">{description}</p>}
      {action &&
        (action.href ? (
          <a
            href={action.href}
            className="inline-flex px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-sm transition-colors"
          >
            {action.label}
          </a>
        ) : (
          <button
            type="button"
            onClick={action.onClick}
            className="inline-flex px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-sm transition-colors"
          >
            {action.label}
          </button>
        ))}
    </div>
  );
}

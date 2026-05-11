"use client";

import type { ReactNode } from "react";

export type ResponsiveTableColumn<T> = {
  key: string;
  header: string;
  className?: string;
  render: (row: T) => ReactNode;
};

type Props<T> = {
  rows: T[];
  columns: ResponsiveTableColumn<T>[];
  rowKey: (row: T) => string;
  empty?: ReactNode;
};

/** Renders a table on md+ and stacked cards below md. */
export function ResponsiveTable<T>({ rows, columns, rowKey, empty }: Props<T>) {
  if (rows.length === 0) {
    return <div className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">{empty ?? "No rows."}</div>;
  }
  return (
    <>
      <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/80">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className={`text-left font-semibold text-slate-700 dark:text-slate-200 px-3 py-2 ${c.className ?? ""}`}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={rowKey(row)} className="border-t border-slate-100 dark:border-slate-800">
                {columns.map((c) => (
                  <td key={c.key} className={`px-3 py-2 text-slate-800 dark:text-slate-100 ${c.className ?? ""}`}>
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="md:hidden space-y-3">
        {rows.map((row) => (
          <li
            key={rowKey(row)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-2 shadow-sm"
          >
            {columns.map((c) => (
              <div key={c.key} className="flex flex-col gap-0.5">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{c.header}</span>
                <div className="text-sm">{c.render(row)}</div>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </>
  );
}

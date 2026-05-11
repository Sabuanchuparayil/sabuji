"use client";

import { forwardRef, useId, type SelectHTMLAttributes } from "react";

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, className = "", id, children, ...props }, ref) => {
    const uid = useId();
    const selectId = id ?? uid;
    return (
      <div className="w-full">
        {label ? (
          <label htmlFor={selectId} className="mb-1.5 block text-sm font-medium text-slate-700">
            {label}
          </label>
        ) : null}
        <select
          ref={ref}
          id={selectId}
          className={`w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition-colors
            focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-0
            disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500
            ${error ? "border-rose-400" : "border-slate-200"} ${className}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={
            [
              hint && !error ? `${selectId}-hint` : "",
              error ? `${selectId}-err` : "",
            ]
              .filter(Boolean)
              .join(" ") || undefined
          }
          {...props}
        >
          {children}
        </select>
        {hint && !error ? (
          <p id={`${selectId}-hint`} className="mt-1 text-xs text-slate-500">
            {hint}
          </p>
        ) : null}
        {error ? (
          <p id={`${selectId}-err`} className="mt-1 text-xs text-rose-600" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    );
  },
);
Select.displayName = "Select";

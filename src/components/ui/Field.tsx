"use client";

import { useId, type ReactElement, cloneElement } from "react";

export interface FieldProps {
  label?: string;
  error?: string;
  hint?: string;
  className?: string;
  /** Single form control element (Input, Select, PasswordInput forwarded). Gets id + aria-describedby when needed. */
  children: ReactElement<{ id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }>;
}

/**
 * Wraps one control with label, hint, error and consistent accessibility wiring.
 */
export function Field({ label, error, hint, className = "", children }: FieldProps) {
  const uid = useId();
  const fieldId = children.props.id ?? `${uid}-field`;

  const descIds: string[] = [];
  if (error) descIds.push(`${fieldId}-err`);
  else if (hint) descIds.push(`${fieldId}-hint`);
  const describedBy =
    descIds.length > 0 ? (children.props["aria-describedby"] ? `${children.props["aria-describedby"]} ${descIds.join(" ")}` : descIds.join(" ")) : children.props["aria-describedby"];

  const control = cloneElement(children, {
    id: fieldId,
    "aria-invalid": error ? true : children.props["aria-invalid"],
    "aria-describedby": describedBy,
  });

  return (
    <div className={`w-full ${className}`}>
      {label ? (
        <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
          {label}
        </label>
      ) : null}
      {control}
      {hint && !error ? (
        <p id={`${fieldId}-hint`} className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${fieldId}-err`} className="mt-1 text-xs text-rose-600 dark:text-rose-400" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

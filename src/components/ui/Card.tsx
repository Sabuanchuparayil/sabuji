import type { ReactNode } from "react";

type CardShadow = "none" | "sm" | "md";

const shadowClasses: Record<CardShadow, string> = {
  none: "shadow-none",
  sm: "shadow-sm",
  md: "shadow-md",
};

export function Card({
  children,
  className = "",
  header,
  shadow = "sm",
  padding = "p-6",
}: {
  children: ReactNode;
  className?: string;
  header?: ReactNode;
  shadow?: CardShadow;
  padding?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white ${shadowClasses[shadow]} ${className}`}
    >
      {header ? (
        <div className="border-b border-slate-100 px-6 py-4 font-semibold text-slate-900">{header}</div>
      ) : null}
      <div className={padding}>{children}</div>
    </div>
  );
}

import { type HTMLAttributes } from "react";

export interface SpinnerProps extends HTMLAttributes<HTMLDivElement> {
  size?: "sm" | "md" | "lg";
}

const sizeClasses = { sm: "h-4 w-4", md: "h-5 w-5", lg: "h-8 w-8" };

export function Spinner({ size = "md", className = "", ...props }: SpinnerProps) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`inline-block ${sizeClasses[size]} border-2 border-current/30 border-t-current rounded-full animate-spin ${className}`}
      {...props}
    >
      <span className="sr-only">Loading…</span>
    </div>
  );
}

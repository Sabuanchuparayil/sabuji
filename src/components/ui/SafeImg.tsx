"use client";

import { useCallback, useEffect, useState } from "react";
import { normalizeExternalImageUrlForDisplay } from "@/lib/external-image-url";

type Props = Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src?: string | null;
  /** Shown when src is missing or fails to load (default: platform icon). */
  fallbackSrc?: string;
};

type Phase = "primary" | "fallback" | "dead";

/**
 * Image that falls back when the URL is missing, the host is unreachable, or /uploads files 404 after redeploy.
 */
export function SafeImg({
  src,
  alt = "",
  className,
  fallbackSrc = "/sabuji-icon.svg",
  onError: onErrorProp,
  ...rest
}: Props) {
  const [phase, setPhase] = useState<Phase>("primary");
  const trimmed = normalizeExternalImageUrlForDisplay(src?.trim() ?? "");

  useEffect(() => {
    setPhase("primary");
  }, [src]);

  const onError = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      onErrorProp?.(e);
      setPhase((p) => {
        if (p === "primary") {
          if (trimmed && fallbackSrc && trimmed !== fallbackSrc) return "fallback";
          return "dead";
        }
        return "dead";
      });
    },
    [fallbackSrc, onErrorProp, trimmed]
  );

  if (phase === "dead") {
    return (
      <span
        className={`inline-flex items-center justify-center bg-slate-100 text-slate-400 ${className ?? ""}`}
        role="img"
        aria-label={alt || "Image unavailable"}
      >
        <svg className="w-1/3 h-1/3 max-w-8 max-h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14M4 6h16v12H4V6z"
          />
        </svg>
      </span>
    );
  }

  const url = !trimmed ? fallbackSrc : phase === "fallback" ? fallbackSrc : trimmed;

  return <img src={url} alt={alt} className={className} {...rest} onError={onError} />;
}

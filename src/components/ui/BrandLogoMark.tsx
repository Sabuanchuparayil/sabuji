"use client";

import { useState } from "react";
import { normalizeExternalImageUrlForDisplay } from "@/lib/external-image-url";

type Props = {
  logoUrl?: string | null;
  businessName: string;
  className?: string;
};

/**
 * Remote brand logos from DB may use http:// (mixed content on HTTPS) or point at dead hosts.
 * We normalize to https where possible and fall back to an initial when the image fails.
 */
export function BrandLogoMark({ logoUrl, businessName, className }: Props) {
  const [failed, setFailed] = useState(false);
  const src = normalizeExternalImageUrlForDisplay(logoUrl ?? "");
  const initial = businessName.charAt(0).toUpperCase() || "?";
  const baseLetter =
    "flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-100 to-violet-100 text-indigo-600 text-sm font-bold shrink-0";
  if (!src || failed) {
    return <span className={className ? `${baseLetter} ${className}` : baseLetter}>{initial}</span>;
  }
  return (
    <img
      src={src}
      alt=""
      className={
        className ??
        "h-9 w-9 rounded-lg object-contain border border-slate-100 shrink-0 bg-white"
      }
      onError={() => setFailed(true)}
    />
  );
}

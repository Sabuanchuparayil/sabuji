"use client";

import { useMemo } from "react";

export type BreadcrumbSeg = { label: string; href?: string };

/**
 * Build breadcrumb items from path segments (first segment is usually empty for "/").
 */
export function useBreadcrumbs(segments: BreadcrumbSeg[]) {
  return useMemo(() => segments.filter((s) => s.label.trim().length > 0), [segments]);
}

"use client";

import { useEffect, useRef } from "react";

/** Native <details> menu that closes on item click, outside click and Escape. */
export function OverflowMenu({
  summary,
  summaryClassName,
  panelClassName,
  className,
  children,
}: {
  summary: React.ReactNode;
  summaryClassName: string;
  panelClassName: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = () => ref.current?.removeAttribute("open");
    const onPointerDown = (e: PointerEvent) => {
      if (ref.current && e.target instanceof Node && !ref.current.contains(e.target)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return (
    <details ref={ref} className={`relative ${className ?? ""}`}>
      <summary className={`${summaryClassName} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
        {summary}
      </summary>
      <div className={panelClassName} onClick={() => ref.current?.removeAttribute("open")}>
        {children}
      </div>
    </details>
  );
}

"use client";

import { useRef, useCallback } from "react";
import { useMarketingTheme } from "./MarketingThemeProvider";

export function MarketingThemeToggle() {
  const { theme, toggleTheme } = useMarketingTheme();
  const btnRef = useRef<HTMLButtonElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLight = theme === "light";

  const clearLeaveTimeout = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  const handleMouseEnter = useCallback(() => {
    clearLeaveTimeout();
    btnRef.current?.classList.add("tt-hovering");
  }, [clearLeaveTimeout]);

  const handleMouseLeave = useCallback(() => {
    timeoutRef.current = setTimeout(() => {
      btnRef.current?.classList.remove("tt-hovering");
    }, 1300);
  }, []);

  const handleClick = useCallback(() => {
    clearLeaveTimeout();
    btnRef.current?.classList.remove("tt-hovering");
    toggleTheme();
  }, [clearLeaveTimeout, toggleTheme]);

  const tooltipText = isLight
    ? "Switch to dark mode"
    : "Switch to light mode";

  return (
    <>
      <style>{`
        .theme-toggle{position:relative;display:flex;align-items:center;width:72px;height:34px;border-radius:100px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.12);cursor:pointer;padding:0;flex-shrink:0;transition:border-color .3s,box-shadow .3s,background .3s;outline:none}
        .tt-sun,.tt-moon{position:absolute;font-size:14px;line-height:1;pointer-events:none;z-index:1;transition:opacity .3s,transform .3s}
        .tt-sun{left:9px;opacity:0.35}.tt-moon{right:9px;opacity:0.85}
        .tt-thumb{position:absolute;width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,#6c47ff,#00e5a0);box-shadow:0 2px 8px rgba(108,71,255,0.5);left:3px;transition:left .3s cubic-bezier(.34,1.56,.64,1),background .3s,box-shadow .3s;z-index:2;pointer-events:none}
        .tt-tip{position:absolute;top:calc(100% + 10px);left:50%;transform:translateX(-50%) translateY(4px);white-space:nowrap;background:var(--background-tertiary);border:1px solid var(--border);color:var(--muted-foreground);font-size:11px;padding:5px 10px;border-radius:7px;pointer-events:none;opacity:0;transition:opacity .3s,transform .3s;z-index:9999}
        .light .theme-toggle{background:rgba(18,64,171,0.07);border-color:rgba(18,64,171,0.18)}
        .light .theme-toggle .tt-thumb{left:calc(100% - 29px);background:linear-gradient(135deg,#1240AB,#38BDF8);box-shadow:0 2px 8px rgba(18,64,171,0.45)}
        .light .theme-toggle .tt-sun{opacity:0.9}.light .theme-toggle .tt-moon{opacity:0.3}
        html:not(.light) .theme-toggle:hover{border-color:rgba(108,71,255,0.45);box-shadow:0 0 0 3px rgba(108,71,255,0.12);background:rgba(255,255,255,0.09)}
        html:not(.light) .theme-toggle:hover .tt-thumb{left:calc(50% - 13px)}
        html:not(.light) .theme-toggle:hover .tt-sun{opacity:0.8;transform:scale(1.15)}
        html:not(.light) .theme-toggle:hover .tt-moon{opacity:0.4}
        html:not(.light) .theme-toggle:hover .tt-tip{opacity:1;transform:translateX(-50%) translateY(0)}
        .light .theme-toggle:hover{border-color:rgba(18,64,171,0.35);box-shadow:0 0 0 3px rgba(18,64,171,0.1)}
        .light .theme-toggle:hover .tt-thumb{left:calc(50% - 13px)}
        .light .theme-toggle:hover .tt-sun{opacity:0.45;transform:scale(0.9)}
        .light .theme-toggle:hover .tt-moon{opacity:0.85;transform:scale(1.1)}
        .light .theme-toggle:hover .tt-tip{opacity:1;transform:translateX(-50%) translateY(0)}
        .theme-toggle.tt-hovering{transition:border-color 1.2s ease,box-shadow 1.2s ease,background 1.2s ease}
        .theme-toggle.tt-hovering .tt-sun{transition:opacity 1.2s ease,transform 1.2s ease}
        .theme-toggle.tt-hovering .tt-moon{transition:opacity 1.2s ease,transform 1.2s ease}
        .theme-toggle.tt-hovering .tt-thumb{transition:left 1.2s cubic-bezier(.25,.1,.25,1),background 1.2s ease,box-shadow 1.2s ease}
        .theme-toggle.tt-hovering .tt-tip{transition:opacity .6s ease .4s,transform .6s ease .4s}
      `}</style>
      <button
        ref={btnRef}
        className="theme-toggle"
        aria-label={tooltipText}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
      >
        <span className="tt-sun" aria-hidden="true">
          ☀️
        </span>
        <span className="tt-moon" aria-hidden="true">
          🌙
        </span>
        <span className="tt-thumb" />
        <span className="tt-tip">{tooltipText}</span>
      </button>
    </>
  );
}

"use client";

import { useState, useRef, useEffect } from "react";

const INDUSTRIES = [
  "E-commerce",
  "SaaS",
  "Agency",
  "Consulting",
  "Healthcare",
  "Finance",
  "Real Estate",
  "Education",
  "Hospitality",
  "Retail",
  "Manufacturing",
  "Technology",
  "Marketing",
  "Media",
  "Non-profit",
  "Legal",
  "Fitness",
  "Food & Beverage",
  "Travel",
  "Beauty & Cosmetics",
  "Other",
];

interface IndustryMultiSelectProps {
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}

export function IndustryMultiSelect({
  value,
  onChange,
  placeholder = "Select industries...",
  required = false,
  className = "",
}: IndustryMultiSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggle = (item: string) => {
    const next = value.includes(item)
      ? value.filter((v) => v !== item)
      : [...value, item];
    onChange(next);
  };

  const displayText = value.length > 0 ? value.join(", ") : "";

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`w-full px-3 py-2 text-left border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white min-h-[42px] ${
          !displayText ? "text-gray-500" : "text-gray-900"
        }`}
      >
        {displayText || placeholder}
      </button>
      {open && (
        <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-auto">
          {INDUSTRIES.map((item) => (
            <label
              key={item}
              className="flex items-center gap-2 px-3 py-2 hover:bg-gray-50 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={value.includes(item)}
                onChange={() => toggle(item)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm text-gray-900">{item}</span>
            </label>
          ))}
        </div>
      )}
      {required && value.length === 0 && (
        <p className="mt-1 text-xs text-red-600">Select at least one industry</p>
      )}
    </div>
  );
}

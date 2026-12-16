"use client";

import Link from "next/link";
import { useState } from "react";
import {
  EMPTY,
  recommend,
  type Answers,
  type ClientBrands,
  type Focus,
  type OwnBrands,
  type Who,
} from "@/lib/product-chooser";

type Option<T extends string> = { value: T; label: string };

function Question<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="mb-6">
      <legend className="mb-3 text-[15px] font-semibold" style={{ color: "var(--foreground)" }}>
        {legend}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const checked = value === option.value;
          return (
            <label
              key={option.value}
              className="cursor-pointer rounded-full px-4 py-2 text-[13px] font-medium transition-colors"
              style={{
                border: `1px solid ${checked ? "var(--primary)" : "var(--border)"}`,
                background: checked ? "rgba(108,71,255,0.15)" : "var(--background-card)",
                color: checked ? "var(--foreground)" : "var(--muted-foreground)",
              }}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ProductChooser() {
  const [answers, setAnswers] = useState<Answers>(EMPTY);
  const set = <K extends keyof Answers>(key: K, value: Answers[K]) =>
    setAnswers((prev) => ({ ...prev, [key]: value }));
  const result = recommend(answers);

  return (
    <div className="rounded-2xl p-6 md:p-8" style={{ border: "1px solid var(--border)", background: "var(--background-card)" }}>
      <Question<Who>
        legend="Whose marketing do you run?"
        name="who"
        value={answers.who}
        onChange={(value) => setAnswers({ ...EMPTY, who: value })}
        options={[
          { value: "own", label: "My own business" },
          { value: "clients", label: "Clients' brands" },
          { value: "both", label: "Both" },
        ]}
      />

      {answers.who === "own" ? (
        <>
          <Question<Focus>
            legend="What do you need most?"
            name="focus"
            value={answers.focus}
            onChange={(value) => set("focus", value)}
            options={[
              { value: "posting", label: "Regular posts and a plan" },
              { value: "leads", label: "Finding new customers" },
              { value: "messages", label: "Answering customer messages" },
            ]}
          />
          <Question<OwnBrands>
            legend="How many brands do you run?"
            name="own-brands"
            value={answers.ownBrands}
            onChange={(value) => set("ownBrands", value)}
            options={[
              { value: "1", label: "1" },
              { value: "2", label: "2" },
              { value: "3", label: "3" },
              { value: "4+", label: "4 or more" },
            ]}
          />
        </>
      ) : null}

      {answers.who === "clients" || answers.who === "both" ? (
        <>
          <Question<ClientBrands>
            legend="How many client brands?"
            name="client-brands"
            value={answers.clientBrands}
            onChange={(value) => set("clientBrands", value)}
            options={[
              { value: "1", label: "1" },
              { value: "2-5", label: "2 to 5" },
              { value: "6-10", label: "6 to 10" },
              { value: "11+", label: "More than 10" },
            ]}
          />
          <Question<"yes" | "no">
            legend="Do clients need a branded portal or white-label reports?"
            name="white-label"
            value={answers.whiteLabel === null ? null : answers.whiteLabel ? "yes" : "no"}
            onChange={(value) => set("whiteLabel", value === "yes")}
            options={[
              { value: "yes", label: "Yes" },
              { value: "no", label: "Not yet" },
            ]}
          />
        </>
      ) : null}

      <div aria-live="polite">
        {result ? (
          <div className="mt-2 rounded-xl p-5" style={{ border: "1px solid rgba(108,71,255,0.4)", background: "rgba(108,71,255,0.08)" }}>
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em]" style={{ color: "var(--primary)" }}>
              We recommend
            </p>
            <p className="mt-1 text-[20px] font-bold" style={{ color: "var(--foreground)" }}>
              {result.product === "business" ? "Sabuji Social OS" : "Sabuji for agencies"} · {result.plan}
            </p>
            <p className="mt-2 text-[14px] leading-relaxed" style={{ color: "var(--muted-foreground)" }}>
              {result.reason}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                href={result.href}
                className="rounded-lg px-5 py-2.5 text-[13px] font-semibold text-white no-underline"
                style={{ background: "var(--primary)" }}
              >
                {result.cta}
              </Link>
              <button
                type="button"
                onClick={() => setAnswers(EMPTY)}
                className="rounded-lg px-4 py-2.5 text-[13px] font-medium"
                style={{ border: "1px solid var(--border)", color: "var(--muted-foreground)" }}
              >
                Start again
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

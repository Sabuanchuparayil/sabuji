"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { notify } from "@/lib/notify";
import { messageFromApi } from "@/lib/errors";
import { TargetingBuilder } from "@/components/dashboard/TargetingBuilder";

interface Client {
  id: string;
  businessName: string;
}

interface Connection {
  id: string;
  platform: string;
  accountName: string;
}

const META_AD_PLATFORMS = ["meta", "facebook", "instagram"];

function getEnabledAdPlatforms(): string[] {
  const platforms = [...META_AD_PLATFORMS];
  if (process.env.NEXT_PUBLIC_ENABLE_ADS_TWITTER === "true") platforms.push("twitter");
  if (process.env.NEXT_PUBLIC_ENABLE_ADS_LINKEDIN === "true") platforms.push("linkedin");
  if (process.env.NEXT_PUBLIC_ENABLE_ADS_TIKTOK === "true") platforms.push("tiktok_ads");
  if (process.env.NEXT_PUBLIC_ENABLE_ADS_GOOGLE === "true") platforms.push("google_ads");
  return platforms;
}

const AD_PLATFORMS = getEnabledAdPlatforms();

export default function AdCreateWizardPage() {
  const apiFetch = useDashboardFetch();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState("");
  const [connections, setConnections] = useState<Connection[]>([]);
  const [connectionId, setConnectionId] = useState("");
  const [name, setName] = useState("");
  const [objective, setObjective] = useState("awareness");
  const [dailyBudget, setDailyBudget] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [targeting, setTargeting] = useState({
    geoLocations: { countries: ["US"] as string[] },
    ageMin: 18,
    ageMax: 65,
  } as Record<string, unknown>);
  const [scheduleJson, setScheduleJson] = useState("{}");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiFetch("/api/clients")
      .then((r) => r.json())
      .then((data: Client[] | { items?: Client[] }) => {
        const list = Array.isArray(data) ? data : data?.items ?? [];
        setClients(list);
        setClientId((p) => p || list[0]?.id || "");
      })
      .catch(() => setClients([]));
  }, [apiFetch]);

  const loadConnections = useCallback(async () => {
    if (!clientId) return;
    const res = await apiFetch(`/api/social/connections?clientId=${encodeURIComponent(clientId)}`);
    if (!res.ok) {
      setConnections([]);
      return;
    }
    const data = await res.json();
    const raw = Array.isArray(data) ? data : data.items ?? [];
    const filtered = raw.filter((c: Connection) =>
      AD_PLATFORMS.includes(String(c.platform).toLowerCase())
    );
    setConnections(filtered);
    setConnectionId(filtered[0]?.id ?? "");
  }, [apiFetch, clientId]);

  useEffect(() => {
    loadConnections();
  }, [loadConnections]);

  const submit = async () => {
    let schedule: Record<string, unknown> | undefined;
    try {
      const s = scheduleJson?.trim();
      schedule = s && s !== "{}" ? JSON.parse(s) : undefined;
    } catch {
      notify.error("Schedule must be valid JSON");
      return;
    }
    const budgetNum = dailyBudget.trim() ? Number(dailyBudget) : undefined;
    setBusy(true);
    try {
      const res = await apiFetch("/api/social/ads/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          connectionId,
          name: name.trim(),
          objective,
          budget: { daily: budgetNum, currency },
          targeting,
          schedule,
        }),
      });
      if (res.ok) {
        const camp = await res.json();
        notify.success("Campaign created");
        router.push(`/dashboard/ads/${camp.id}`);
        return;
      }
      const err = await res.json().catch(() => ({}));
      notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto space-y-6">
      <Link href="/dashboard/ads" className="text-sm text-indigo-600 hover:underline">
        ← Ad Manager
      </Link>
      <h1 className="text-2xl font-semibold text-slate-900">New campaign</h1>
      <div className="flex gap-2 text-xs text-slate-500">
        {[1, 2, 3, 4, 5].map((s) => (
          <span key={s} className={step === s ? "font-bold text-indigo-600" : ""}>
            Step {s}
          </span>
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-4 bg-white border border-slate-200 rounded-xl p-5">
          <label className="block text-sm font-medium text-slate-700">Brand</label>
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          >
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.businessName}
              </option>
            ))}
          </select>
          <label className="block text-sm font-medium text-slate-700">Ad account connection</label>
          <select
            value={connectionId}
            onChange={(e) => setConnectionId(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          >
            {connections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.platform} — {c.accountName}
              </option>
            ))}
          </select>
          {connections.length === 0 && (
            <p className="text-xs text-amber-700">Connect Meta, or Google Ads / TikTok Ads when those are enabled, for this brand first.</p>
          )}
          <button type="button" onClick={() => setStep(2)} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm">
            Next
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4 bg-white border border-slate-200 rounded-xl p-5">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Campaign name"
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
          <select
            value={objective}
            onChange={(e) => setObjective(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          >
            <option value="awareness">Awareness</option>
            <option value="traffic">Traffic</option>
            <option value="engagement">Engagement</option>
            <option value="leads">Leads</option>
            <option value="sales">Sales</option>
          </select>
          <div className="flex gap-2">
            <input
              value={dailyBudget}
              onChange={(e) => setDailyBudget(e.target.value)}
              placeholder="Daily budget"
              type="number"
              className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
            <input
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              placeholder="USD"
              className="w-24 border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(1)} className="px-4 py-2 border rounded-lg text-sm">
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                const platform = connections.find((c) => c.id === connectionId)?.platform ?? "";
                const campaignLevel = platform === "google_ads" || platform === "tiktok_ads";
                if (campaignLevel && !(Number(dailyBudget) > 0)) {
                  notify.error("Enter a daily budget");
                  return;
                }
                setStep(campaignLevel ? 5 : 3);
              }}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <h3 className="text-sm font-medium text-slate-700 mb-3">Audience Targeting</h3>
            <TargetingBuilder
              value={targeting as any}
              onChange={(data) => setTargeting(data as Record<string, unknown>)}
              platform={connections.find((c) => c.id === connectionId)?.platform ?? "facebook"}
            />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(2)} className="px-4 py-2 border rounded-lg text-sm">
              Back
            </button>
            <button type="button" onClick={() => setStep(4)} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm">
              Next
            </button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4 bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-sm text-slate-600">Schedule JSON (optional) e.g. {"{"} "startDate": "2025-04-01", "endDate": "2025-05-01" {"}"}</p>
          <textarea
            value={scheduleJson}
            onChange={(e) => setScheduleJson(e.target.value)}
            rows={5}
            className="w-full font-mono text-xs border border-slate-300 rounded-lg px-3 py-2"
          />
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(3)} className="px-4 py-2 border rounded-lg text-sm">
              Back
            </button>
            <button type="button" onClick={() => setStep(5)} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm">
              Next
            </button>
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="space-y-4 bg-white border border-slate-200 rounded-xl p-5 text-sm text-slate-700">
          <h3 className="font-semibold text-slate-900 mb-3">Campaign Summary</h3>
          <div className="grid gap-3 bg-slate-50 rounded-lg p-4">
            <p>
              <strong>Name:</strong> {name}
            </p>
            <p>
              <strong>Objective:</strong> {objective}
            </p>
            <p>
              <strong>Budget:</strong> {dailyBudget || "—"} {currency}/day
            </p>
            <p>
              <strong>Locations:</strong>{" "}
              {(targeting.geoLocations as any)?.countries?.length > 0
                ? (targeting.geoLocations as any).countries.join(", ")
                : "Worldwide"}
            </p>
            <p>
              <strong>Age:</strong> {(targeting.ageMin as number) ?? 18} - {(targeting.ageMax as number) ?? 65}
            </p>
            <p>
              <strong>Interests:</strong>{" "}
              {(targeting.interests as any[])?.length > 0
                ? (targeting.interests as any[]).map((i: any) => i.name).join(", ")
                : "None selected"}
            </p>
          </div>
          <p className="text-xs text-slate-500">
            {connections.find((c) => c.id === connectionId)?.platform === "google_ads" ||
            connections.find((c) => c.id === connectionId)?.platform === "tiktok_ads"
              ? "This creates a paused campaign. Ad groups and creatives are managed in Google Ads or TikTok Ads Manager."
              : "After creating, you'll be able to add ad sets and creatives before launching."}
          </p>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={() => setStep(4)} className="px-4 py-2 border rounded-lg text-sm">
              Back
            </button>
            <button
              type="button"
              disabled={busy || !name.trim() || !connectionId}
              onClick={submit}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm disabled:opacity-50"
            >
              {busy ? "Creating…" : "Create draft"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

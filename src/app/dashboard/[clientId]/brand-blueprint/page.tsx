"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useDashboardFetch } from "@/app/dashboard/DashboardTokenProvider";
import { Button } from "@/components/ui/Button";
import { Breadcrumb } from "@/components/navigation/Breadcrumb";
import { BrandVoiceCard } from "@/components/dashboard/BrandVoiceCard";
import { BrandPreviewCard } from "@/components/dashboard/BrandPreviewCard";
import { parseApiError } from "@/lib/api-error";

const STEPS = [
  "Color palette",
  "Typography",
  "Image style",
  "Video style",
  "Mood board",
  "Brand voice",
  "Review",
] as const;

type BrandKitForm = {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  colorPalette?: { hex: string; name?: string; usage?: string }[];
  typography?: { headingFont?: string; bodyFont?: string; accentFont?: string };
  imageStyle?: {
    lighting?: string;
    composition?: string;
    colorGrading?: string;
    moodKeywords?: string;
    avoidInImagery?: string;
  };
  videoStyle?: {
    pacing?: string;
    transitions?: string;
    movement?: string;
    musicMood?: string;
  };
  moodBoardAssetIds?: string[];
};

/** Coerce API `string[]` fields to comma-separated strings for controlled inputs. */
function imageStyleForForm(
  is: BrandKitForm["imageStyle"] | undefined
): BrandKitForm["imageStyle"] | undefined {
  if (!is) return undefined;
  const mood = is.moodKeywords;
  const avoid = is.avoidInImagery;
  return {
    ...is,
    moodKeywords: Array.isArray(mood) ? mood.join(", ") : mood,
    avoidInImagery: Array.isArray(avoid) ? avoid.join(", ") : avoid,
  };
}

function parseCommaListField(v: string | string[] | undefined): string[] | undefined {
  if (v == null) return undefined;
  if (Array.isArray(v)) {
    const out = v.map((s) => String(s).trim()).filter(Boolean);
    return out.length ? out : undefined;
  }
  const s = v.trim();
  if (!s) return undefined;
  return s.split(",").map((x) => x.trim()).filter(Boolean);
}

export default function BrandBlueprintPage() {
  const params = useParams();
  const clientId = params.clientId as string;
  const apiFetch = useDashboardFetch();
  const [step, setStep] = useState(0);
  const [kit, setKit] = useState<BrandKitForm>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [canEdit, setCanEdit] = useState(true);
  const [moodUrl, setMoodUrl] = useState("");
  const [moodName, setMoodName] = useState("");
  const [businessName, setBusinessName] = useState("Your brand");
  const [industry, setIndustry] = useState<string | undefined>();

  const load = useCallback(async () => {
    const res = await apiFetch(`/api/clients/${clientId}/brand-blueprint`);
    if (!res.ok) return;
    const data = await res.json();
    if (data?.brandKit) {
      const k = data.brandKit as BrandKitForm;
      setKit({
        primaryColor: k.primaryColor,
        secondaryColor: k.secondaryColor,
        accentColor: k.accentColor,
        colorPalette: k.colorPalette,
        typography: k.typography,
        imageStyle: imageStyleForForm(k.imageStyle),
        videoStyle: k.videoStyle,
        moodBoardAssetIds: k.moodBoardAssetIds,
      });
    }
  }, [apiFetch, clientId]);

  useEffect(() => {
    load();
    void apiFetch(`/api/clients/${clientId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { businessName?: string; industry?: string } | null) => {
        if (d?.businessName) setBusinessName(d.businessName);
        if (d?.industry) setIndustry(d.industry);
      })
      .catch(() => {});
    apiFetch(`/api/auth/me`)
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => {
        const p = me?.permissions ?? [];
        setCanEdit(p.includes("clients.edit") || me?.agencyRole);
      })
      .catch(() => {});
  }, [load, apiFetch]);

  const savePartial = async (patch: Record<string, unknown>) => {
    setSaving(true);
    setError("");
    try {
      const res = await apiFetch(`/api/clients/${clientId}/brand-blueprint`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brandKit: patch }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(parseApiError(res, data));
        return;
      }
      await load();
    } finally {
      setSaving(false);
    }
  };

  const handleAutoSuggest = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await apiFetch(`/api/clients/${clientId}/brand-blueprint/auto-suggest`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(parseApiError(res, data));
        return;
      }
      const s = data.suggested as BrandKitForm;
      if (s) {
        const formImage = imageStyleForForm(s.imageStyle);
        setKit((prev) => ({
          ...prev,
          colorPalette: s.colorPalette ?? prev.colorPalette,
          imageStyle: { ...prev.imageStyle, ...formImage },
          videoStyle: { ...prev.videoStyle, ...s.videoStyle },
        }));
        await savePartial({
          colorPalette: s.colorPalette,
          imageStyle: {
            ...s.imageStyle,
            moodKeywords: parseCommaListField(s.imageStyle?.moodKeywords),
            avoidInImagery: parseCommaListField(s.imageStyle?.avoidInImagery),
          },
          videoStyle: s.videoStyle,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const addMoodBoardRef = async () => {
    const url = moodUrl.trim();
    if (!url) return;
    setSaving(true);
    setError("");
    try {
      const create = await apiFetch(`/api/clients/${clientId}/brand-assets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "mood_board",
          name: moodName.trim() || "Mood board",
          url,
          notes: "Brand blueprint mood reference",
        }),
      });
      if (!create.ok) {
        const data = await create.json().catch(() => ({}));
        setError(data.error ?? "Could not create asset");
        return;
      }
      const asset = await create.json();
      const nextIds = [...(kit.moodBoardAssetIds ?? []), asset.id];
      setKit((k) => ({ ...k, moodBoardAssetIds: nextIds }));
      setMoodUrl("");
      setMoodName("");
      await savePartial({ moodBoardAssetIds: nextIds });
    } finally {
      setSaving(false);
    }
  };

  const compile = async () => {
    setSaving(true);
    setError("");
    try {
      const res = await apiFetch(`/api/clients/${clientId}/brand-blueprint/compile`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(parseApiError(res, data));
        return;
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-dashboard-gradient p-6 md:p-8 max-w-3xl mx-auto">
      <div className="mb-6">
        <Breadcrumb items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Brand", href: `/dashboard/${clientId}` }, { label: "Blueprint" }]} />
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-2">Brand blueprint</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Colors, typography, image/video style, and voice for AI content.</p>
      </div>

      <div className="flex flex-wrap gap-1 mb-6">
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(i)}
            className={`px-2 py-1 text-xs rounded-lg ${step === i ? "bg-indigo-600 text-white" : "bg-slate-100 dark:bg-slate-800"}`}
          >
            {i + 1}. {label}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-red-600 mb-4">{error}</p>}

      {step === 0 && (
        <div className="space-y-4 bg-white dark:bg-slate-900 border rounded-xl p-6">
          <div className="flex justify-between items-center">
            <h2 className="font-semibold">Color palette</h2>
            <Button type="button" variant="secondary" size="sm" onClick={handleAutoSuggest} disabled={saving || !canEdit}>
              Auto-suggest
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(["primaryColor", "secondaryColor", "accentColor"] as const).map((key) => (
              <div key={key}>
                <label className="text-xs text-slate-500 capitalize">{key.replace("Color", " color")}</label>
                <input
                  type="text"
                  value={kit[key] ?? ""}
                  onChange={(e) => setKit((k) => ({ ...k, [key]: e.target.value }))}
                  className="w-full border rounded px-2 py-1 text-sm"
                  placeholder="#000000"
                />
              </div>
            ))}
          </div>
          <Button
            onClick={() => savePartial({ primaryColor: kit.primaryColor, secondaryColor: kit.secondaryColor, accentColor: kit.accentColor })}
            disabled={saving || !canEdit}
          >
            Save colors
          </Button>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-4 bg-white dark:bg-slate-900 border rounded-xl p-6">
          <h2 className="font-semibold">Typography</h2>
          {(["headingFont", "bodyFont", "accentFont"] as const).map((f) => (
            <div key={f}>
              <label className="text-xs text-slate-500">{f}</label>
              <input
                type="text"
                value={kit.typography?.[f] ?? ""}
                onChange={(e) =>
                  setKit((k) => ({
                    ...k,
                    typography: { ...k.typography, [f]: e.target.value },
                  }))
                }
                className="w-full border rounded px-2 py-1 text-sm"
                placeholder="e.g. Inter"
              />
            </div>
          ))}
          <Button
            onClick={() => savePartial({ typography: kit.typography })}
            disabled={saving || !canEdit}
          >
            Save typography
          </Button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4 bg-white dark:bg-slate-900 border rounded-xl p-6">
          <div className="flex justify-between">
            <h2 className="font-semibold">Image style</h2>
            <Button type="button" variant="secondary" size="sm" onClick={handleAutoSuggest} disabled={saving || !canEdit}>
              Auto-suggest
            </Button>
          </div>
          {(["lighting", "composition", "colorGrading"] as const).map((f) => (
            <div key={f}>
              <label className="text-xs text-slate-500 capitalize">{f.replace(/([A-Z])/g, " $1")}</label>
              <input
                type="text"
                value={kit.imageStyle?.[f] ?? ""}
                onChange={(e) =>
                  setKit((k) => ({
                    ...k,
                    imageStyle: { ...k.imageStyle, [f]: e.target.value },
                  }))
                }
                className="w-full border rounded px-2 py-1 text-sm"
              />
            </div>
          ))}
          <div>
            <label className="text-xs text-slate-500">Mood keywords (comma-separated)</label>
            <input
              type="text"
              value={kit.imageStyle?.moodKeywords ?? ""}
              onChange={(e) =>
                setKit((k) => ({
                  ...k,
                  imageStyle: { ...k.imageStyle, moodKeywords: e.target.value },
                }))
              }
              className="w-full border rounded px-2 py-1 text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-slate-500">Avoid in imagery (comma-separated)</label>
            <input
              type="text"
              value={kit.imageStyle?.avoidInImagery ?? ""}
              onChange={(e) =>
                setKit((k) => ({
                  ...k,
                  imageStyle: { ...k.imageStyle, avoidInImagery: e.target.value },
                }))
              }
              className="w-full border rounded px-2 py-1 text-sm"
            />
          </div>
          <Button
            onClick={() =>
              savePartial({
                imageStyle: {
                  ...kit.imageStyle,
                  moodKeywords: parseCommaListField(kit.imageStyle?.moodKeywords),
                  avoidInImagery: parseCommaListField(kit.imageStyle?.avoidInImagery),
                },
              })
            }
            disabled={saving || !canEdit}
          >
            Save image style
          </Button>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4 bg-white dark:bg-slate-900 border rounded-xl p-6">
          <h2 className="font-semibold">Video style</h2>
          {(["pacing", "transitions", "movement", "musicMood"] as const).map((f) => (
            <div key={f}>
              <label className="text-xs text-slate-500">{f}</label>
              <input
                type="text"
                value={kit.videoStyle?.[f] ?? ""}
                onChange={(e) =>
                  setKit((k) => ({
                    ...k,
                    videoStyle: { ...k.videoStyle, [f]: e.target.value },
                  }))
                }
                className="w-full border rounded px-2 py-1 text-sm"
              />
            </div>
          ))}
          <Button onClick={() => savePartial({ videoStyle: kit.videoStyle })} disabled={saving || !canEdit}>
            Save video style
          </Button>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4 bg-white dark:bg-slate-900 border rounded-xl p-6">
          <h2 className="font-semibold">Mood board</h2>
          <p className="text-sm text-slate-500">Add a public image URL as a style reference (saved as a brand asset).</p>
          <input
            type="text"
            value={moodName}
            onChange={(e) => setMoodName(e.target.value)}
            placeholder="Label (optional)"
            className="w-full border rounded px-2 py-1 text-sm"
          />
          <input
            type="url"
            value={moodUrl}
            onChange={(e) => setMoodUrl(e.target.value)}
            placeholder="https://…"
            className="w-full border rounded px-2 py-1 text-sm"
          />
          <Button onClick={addMoodBoardRef} disabled={saving || !moodUrl.trim() || !canEdit}>
            Add mood board reference
          </Button>
        </div>
      )}

      {step === 5 && (
        <div className="space-y-4 bg-white dark:bg-slate-900 border rounded-xl p-6">
          <h2 className="font-semibold">Brand voice</h2>
          <BrandVoiceCard clientId={clientId} canEdit={canEdit} />
        </div>
      )}

      {step === 6 && (
        <div className="space-y-4 bg-white dark:bg-slate-900 border rounded-xl p-6">
          <h2 className="font-semibold">Review & compile</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">Save a compiled style-lock preset for generation. You can re-run this after any change.</p>
          <BrandPreviewCard brandName={businessName} industry={industry} kit={kit} />
          <details className="text-xs text-slate-500">
            <summary className="cursor-pointer text-slate-600 dark:text-slate-400">Raw brand data (JSON)</summary>
            <pre className="mt-2 bg-slate-100 dark:bg-slate-800 p-3 rounded overflow-x-auto max-h-48 text-[11px]">
              {JSON.stringify(kit, null, 2)}
            </pre>
          </details>
          <Button onClick={compile} disabled={saving || !canEdit}>
            Save &amp; compile preset
          </Button>
        </div>
      )}

      <div className="mt-6 flex justify-between">
        <Button type="button" variant="secondary" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
          Previous
        </Button>
        <Button type="button" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))} disabled={step === STEPS.length - 1}>
          Next
        </Button>
      </div>
    </div>
  );
}

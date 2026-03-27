"use client";

import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { useAdminToken } from "../AdminTokenProvider";
import type {
  MarketingCmsContent,
  MarketingHomepageCms,
  MarketingStubPageCms,
  MarketingPlanCms,
  MarketingPageSlug,
} from "@/lib/cms/marketing.types";
import { MARKETING_PAGE_SLUGS } from "@/lib/cms/marketing.types";

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

const SLUG_LABELS: Record<MarketingPageSlug, string> = {
  about: "About",
  "pulse-check": "Pulse Check",
  "strategy-engine": "Strategy Engine",
  "content-studio": "Content Studio",
  marketplace: "Marketplace",
  analytics: "Analytics",
  "api-docs": "API Docs",
  "partner-programme": "Partner Programme",
};

function Card({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-slate-50 transition-colors"
      >
        <span className="text-sm font-semibold text-slate-900">{title}</span>
        <svg className={`w-4 h-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
      </button>
      {open && <div className="px-5 pb-5 border-t border-slate-100 pt-4 space-y-4">{children}</div>}
    </div>
  );
}

function Input({ label, value, onChange, multiline = false, type = "text" }: { label: string; value: string | number; onChange: (v: string) => void; multiline?: boolean; type?: string }) {
  const cls = "w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent";
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-500 mb-1 block">{label}</span>
      {multiline ? (
        <textarea className={cls} rows={3} value={String(value)} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input type={type} className={cls} value={String(value)} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}

function RemoveBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="text-xs text-red-500 hover:text-red-700 shrink-0">Remove</button>
  );
}

function AddBtn({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className="text-xs font-medium text-indigo-600 hover:text-indigo-800 mt-2">+ {label}</button>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                              */
/* ------------------------------------------------------------------ */

export default function WebsiteCmsPage() {
  const token = useAdminToken();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cms, setCms] = useState<MarketingCmsContent | null>(null);

  const apiFetch = useCallback(
    (url: string, opts?: RequestInit) =>
      fetch(url, { ...opts, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...opts?.headers }, credentials: "include" }),
    [token],
  );

  useEffect(() => {
    apiFetch("/api/cms/marketing")
      .then((r) => r.json())
      .then((d) => setCms(d.content as MarketingCmsContent))
      .catch(() => toast.error("Failed to load CMS content"))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  const save = async () => {
    if (!cms) return;
    setSaving(true);
    try {
      const res = await apiFetch("/api/cms/marketing", { method: "PUT", body: JSON.stringify(cms) });
      if (!res.ok) { const d = await res.json().catch(() => ({})); throw new Error(d.error ?? "Save failed"); }
      const d = await res.json();
      setCms(d.content);
      toast.success("Content saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !cms) {
    return <div className="p-8 text-center text-slate-500">{loading ? "Loading..." : "Failed to load CMS"}</div>;
  }

  const h = cms.homepage;

  const setH = (updater: (prev: MarketingHomepageCms) => MarketingHomepageCms) =>
    setCms((prev) => prev ? { ...prev, homepage: updater(prev.homepage) } : prev);

  const setPage = (slug: MarketingPageSlug, partial: Partial<MarketingStubPageCms>) =>
    setCms((prev) => prev ? { ...prev, pages: { ...prev.pages, [slug]: { ...prev.pages[slug], ...partial } } } : prev);

  return (
    <div className="p-6 md:p-8 max-w-4xl mx-auto pb-28">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Website CMS</h1>
          <p className="text-sm text-slate-500 mt-1">Edit marketing page content. Changes take effect on next page load.</p>
        </div>
        <button
          onClick={save}
          disabled={saving}
          className="px-5 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          {saving ? "Saving..." : "Save all changes"}
        </button>
      </div>

      <div className="space-y-4">

        {/* ─── Hero ─── */}
        <Card title="Homepage Hero" defaultOpen>
          <Input label="Badge text" value={h.hero.badge} onChange={(v) => setH((p) => ({ ...p, hero: { ...p.hero, badge: v } }))} />
          <div className="grid grid-cols-3 gap-3">
            <Input label="Title line 1" value={h.hero.titleLine1} onChange={(v) => setH((p) => ({ ...p, hero: { ...p.hero, titleLine1: v } }))} />
            <Input label="Gradient text" value={h.hero.titleGradient} onChange={(v) => setH((p) => ({ ...p, hero: { ...p.hero, titleGradient: v } }))} />
            <Input label="Title line 2" value={h.hero.titleLine2} onChange={(v) => setH((p) => ({ ...p, hero: { ...p.hero, titleLine2: v } }))} />
          </div>
          <Input label="Subtitle" value={h.hero.subtitle} onChange={(v) => setH((p) => ({ ...p, hero: { ...p.hero, subtitle: v } }))} multiline />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Primary CTA label" value={h.hero.primaryCta.label} onChange={(v) => setH((p) => ({ ...p, hero: { ...p.hero, primaryCta: { ...p.hero.primaryCta, label: v } } }))} />
            <Input label="Primary CTA href" value={h.hero.primaryCta.href} onChange={(v) => setH((p) => ({ ...p, hero: { ...p.hero, primaryCta: { ...p.hero.primaryCta, href: v } } }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Secondary CTA label" value={h.hero.secondaryCta.label} onChange={(v) => setH((p) => ({ ...p, hero: { ...p.hero, secondaryCta: { ...p.hero.secondaryCta, label: v } } }))} />
            <Input label="Secondary CTA href" value={h.hero.secondaryCta.href} onChange={(v) => setH((p) => ({ ...p, hero: { ...p.hero, secondaryCta: { ...p.hero.secondaryCta, href: v } } }))} />
          </div>
          <div>
            <span className="text-xs font-medium text-slate-500 block mb-1">Trust bullets</span>
            {h.hero.trustBullets.map((b, i) => (
              <div key={i} className="flex gap-2 mb-1">
                <input className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm" value={b} onChange={(e) => {
                  const arr = [...h.hero.trustBullets]; arr[i] = e.target.value;
                  setH((p) => ({ ...p, hero: { ...p.hero, trustBullets: arr } }));
                }} />
                <RemoveBtn onClick={() => { const arr = h.hero.trustBullets.filter((_, j) => j !== i); setH((p) => ({ ...p, hero: { ...p.hero, trustBullets: arr } })); }} />
              </div>
            ))}
            <AddBtn label="Add bullet" onClick={() => setH((p) => ({ ...p, hero: { ...p.hero, trustBullets: [...p.hero.trustBullets, ""] } }))} />
          </div>
          <Input label="Score dial value" value={h.hero.scoreDialScore} type="number" onChange={(v) => setH((p) => ({ ...p, hero: { ...p.hero, scoreDialScore: Number(v) || 0 } }))} />
        </Card>

        {/* ─── Stats ─── */}
        <Card title="Homepage Stats">
          {h.stats.map((s, i) => (
            <div key={i} className="flex gap-2 items-end">
              <Input label="Value" value={s.value} type="number" onChange={(v) => { const arr = [...h.stats]; arr[i] = { ...arr[i], value: Number(v) || 0 }; setH((p) => ({ ...p, stats: arr })); }} />
              <Input label="Suffix" value={s.suffix} onChange={(v) => { const arr = [...h.stats]; arr[i] = { ...arr[i], suffix: v }; setH((p) => ({ ...p, stats: arr })); }} />
              <Input label="Label" value={s.label} onChange={(v) => { const arr = [...h.stats]; arr[i] = { ...arr[i], label: v }; setH((p) => ({ ...p, stats: arr })); }} />
              <RemoveBtn onClick={() => setH((p) => ({ ...p, stats: p.stats.filter((_, j) => j !== i) }))} />
            </div>
          ))}
          <AddBtn label="Add stat" onClick={() => setH((p) => ({ ...p, stats: [...p.stats, { value: 0, suffix: "", label: "" }] }))} />
        </Card>

        {/* ─── Pulse Steps ─── */}
        <Card title="Pulse Steps (How It Works)">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Section eyebrow" value={h.pulse.eyebrow} onChange={(v) => setH((p) => ({ ...p, pulse: { ...p.pulse, eyebrow: v } }))} />
            <Input label="Heading line 1" value={h.pulse.headingLine1} onChange={(v) => setH((p) => ({ ...p, pulse: { ...p.pulse, headingLine1: v } }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Heading line 2" value={h.pulse.headingLine2} onChange={(v) => setH((p) => ({ ...p, pulse: { ...p.pulse, headingLine2: v } }))} />
            <Input label="Description" value={h.pulse.description} onChange={(v) => setH((p) => ({ ...p, pulse: { ...p.pulse, description: v } }))} multiline />
          </div>
          {h.pulse.steps.map((s, i) => (
            <div key={i} className="flex gap-2 items-end border-t border-slate-100 pt-3">
              <div className="w-16"><Input label="Num" value={s.num} onChange={(v) => { const arr = [...h.pulse.steps]; arr[i] = { ...arr[i], num: v }; setH((p) => ({ ...p, pulse: { ...p.pulse, steps: arr } })); }} /></div>
              <div className="flex-1"><Input label="Title" value={s.title} onChange={(v) => { const arr = [...h.pulse.steps]; arr[i] = { ...arr[i], title: v }; setH((p) => ({ ...p, pulse: { ...p.pulse, steps: arr } })); }} /></div>
              <div className="flex-1"><Input label="Description" value={s.desc} onChange={(v) => { const arr = [...h.pulse.steps]; arr[i] = { ...arr[i], desc: v }; setH((p) => ({ ...p, pulse: { ...p.pulse, steps: arr } })); }} /></div>
              <RemoveBtn onClick={() => setH((p) => ({ ...p, pulse: { ...p.pulse, steps: p.pulse.steps.filter((_, j) => j !== i) } }))} />
            </div>
          ))}
          <AddBtn label="Add step" onClick={() => setH((p) => ({ ...p, pulse: { ...p.pulse, steps: [...p.pulse.steps, { num: String(p.pulse.steps.length + 1).padStart(2, "0"), title: "", desc: "" }] } }))} />
        </Card>

        {/* ─── Features ─── */}
        <Card title="Feature Cards">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Section eyebrow" value={h.features.eyebrow} onChange={(v) => setH((p) => ({ ...p, features: { ...p.features, eyebrow: v } }))} />
            <Input label="Heading" value={h.features.heading} onChange={(v) => setH((p) => ({ ...p, features: { ...p.features, heading: v } }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="CTA label" value={h.features.ctaLabel} onChange={(v) => setH((p) => ({ ...p, features: { ...p.features, ctaLabel: v } }))} />
            <Input label="CTA href" value={h.features.ctaHref} onChange={(v) => setH((p) => ({ ...p, features: { ...p.features, ctaHref: v } }))} />
          </div>
          {h.features.cards.map((c, i) => (
            <div key={i} className="border-t border-slate-100 pt-3 space-y-2">
              <div className="flex gap-2 items-end">
                <div className="w-16"><Input label="Icon" value={c.icon} onChange={(v) => { const arr = [...h.features.cards]; arr[i] = { ...arr[i], icon: v }; setH((p) => ({ ...p, features: { ...p.features, cards: arr } })); }} /></div>
                <div className="w-24"><Input label="Color" value={c.color} onChange={(v) => { const arr = [...h.features.cards]; arr[i] = { ...arr[i], color: v }; setH((p) => ({ ...p, features: { ...p.features, cards: arr } })); }} /></div>
                <div className="flex-1"><Input label="Title" value={c.title} onChange={(v) => { const arr = [...h.features.cards]; arr[i] = { ...arr[i], title: v }; setH((p) => ({ ...p, features: { ...p.features, cards: arr } })); }} /></div>
                <RemoveBtn onClick={() => setH((p) => ({ ...p, features: { ...p.features, cards: p.features.cards.filter((_, j) => j !== i) } }))} />
              </div>
              <Input label="Description" value={c.desc} onChange={(v) => { const arr = [...h.features.cards]; arr[i] = { ...arr[i], desc: v }; setH((p) => ({ ...p, features: { ...p.features, cards: arr } })); }} multiline />
              <div className="flex gap-2">
                <div className="w-32"><Input label="Tag" value={c.tag} onChange={(v) => { const arr = [...h.features.cards]; arr[i] = { ...arr[i], tag: v }; setH((p) => ({ ...p, features: { ...p.features, cards: arr } })); }} /></div>
                <div className="w-24"><Input label="Tag class" value={c.tagClass} onChange={(v) => { const arr = [...h.features.cards]; arr[i] = { ...arr[i], tagClass: v }; setH((p) => ({ ...p, features: { ...p.features, cards: arr } })); }} /></div>
              </div>
            </div>
          ))}
          <AddBtn label="Add feature" onClick={() => setH((p) => ({ ...p, features: { ...p.features, cards: [...p.features.cards, { icon: "", color: "purple", title: "", desc: "", tag: "Live", tagClass: "live" }] } }))} />
        </Card>

        {/* ─── Intelligence ─── */}
        <Card title="Intelligence Cards">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Eyebrow" value={h.intelligence.eyebrow} onChange={(v) => setH((p) => ({ ...p, intelligence: { ...p.intelligence, eyebrow: v } }))} />
            <Input label="Heading line 1" value={h.intelligence.headingLine1} onChange={(v) => setH((p) => ({ ...p, intelligence: { ...p.intelligence, headingLine1: v } }))} />
          </div>
          <Input label="Heading line 2" value={h.intelligence.headingLine2} onChange={(v) => setH((p) => ({ ...p, intelligence: { ...p.intelligence, headingLine2: v } }))} />
          <Input label="Description" value={h.intelligence.description} onChange={(v) => setH((p) => ({ ...p, intelligence: { ...p.intelligence, description: v } }))} multiline />
          {h.intelligence.cards.map((c, i) => (
            <div key={i} className="flex gap-2 items-end border-t border-slate-100 pt-3">
              <div className="w-16"><Input label="Icon" value={c.icon} onChange={(v) => { const arr = [...h.intelligence.cards]; arr[i] = { ...arr[i], icon: v }; setH((p) => ({ ...p, intelligence: { ...p.intelligence, cards: arr } })); }} /></div>
              <div className="flex-1"><Input label="Title" value={c.title} onChange={(v) => { const arr = [...h.intelligence.cards]; arr[i] = { ...arr[i], title: v }; setH((p) => ({ ...p, intelligence: { ...p.intelligence, cards: arr } })); }} /></div>
              <div className="flex-1"><Input label="Description" value={c.desc} onChange={(v) => { const arr = [...h.intelligence.cards]; arr[i] = { ...arr[i], desc: v }; setH((p) => ({ ...p, intelligence: { ...p.intelligence, cards: arr } })); }} /></div>
              <RemoveBtn onClick={() => setH((p) => ({ ...p, intelligence: { ...p.intelligence, cards: p.intelligence.cards.filter((_, j) => j !== i) } }))} />
            </div>
          ))}
          <AddBtn label="Add intel card" onClick={() => setH((p) => ({ ...p, intelligence: { ...p.intelligence, cards: [...p.intelligence.cards, { icon: "", bg: "rgba(108,71,255,0.12)", title: "", desc: "" }] } }))} />
        </Card>

        {/* ─── Market Data ─── */}
        <Card title="Market Data (Charts)">
          {h.marketData.map((m, i) => (
            <div key={i} className="flex gap-2 items-end">
              <div className="w-16"><Input label="Flag" value={m.flag} onChange={(v) => { const arr = [...h.marketData]; arr[i] = { ...arr[i], flag: v }; setH((p) => ({ ...p, marketData: arr })); }} /></div>
              <div className="flex-1"><Input label="Name" value={m.name} onChange={(v) => { const arr = [...h.marketData]; arr[i] = { ...arr[i], name: v }; setH((p) => ({ ...p, marketData: arr })); }} /></div>
              <div className="w-20"><Input label="Social %" value={m.social} type="number" onChange={(v) => { const arr = [...h.marketData]; arr[i] = { ...arr[i], social: Number(v) || 0 }; setH((p) => ({ ...p, marketData: arr })); }} /></div>
              <div className="w-20"><Input label="Score" value={m.score} onChange={(v) => { const arr = [...h.marketData]; arr[i] = { ...arr[i], score: v }; setH((p) => ({ ...p, marketData: arr })); }} /></div>
              <RemoveBtn onClick={() => setH((p) => ({ ...p, marketData: p.marketData.filter((_, j) => j !== i) }))} />
            </div>
          ))}
          <AddBtn label="Add market" onClick={() => setH((p) => ({ ...p, marketData: [...p.marketData, { flag: "", name: "", social: 0, score: "0%" }] }))} />
        </Card>

        {/* ─── Marketplace Logos ─── */}
        <Card title="Marketplace Logos">
          {h.marketplaceLogos.map((m, i) => (
            <div key={i} className="flex gap-2 items-end">
              <div className="w-16"><Input label="Icon" value={m.icon} onChange={(v) => { const arr = [...h.marketplaceLogos]; arr[i] = { ...arr[i], icon: v }; setH((p) => ({ ...p, marketplaceLogos: arr })); }} /></div>
              <div className="flex-1"><Input label="Name" value={m.name} onChange={(v) => { const arr = [...h.marketplaceLogos]; arr[i] = { ...arr[i], name: v }; setH((p) => ({ ...p, marketplaceLogos: arr })); }} /></div>
              <div className="w-24"><Input label="Region" value={m.region} onChange={(v) => { const arr = [...h.marketplaceLogos]; arr[i] = { ...arr[i], region: v }; setH((p) => ({ ...p, marketplaceLogos: arr })); }} /></div>
              <RemoveBtn onClick={() => setH((p) => ({ ...p, marketplaceLogos: p.marketplaceLogos.filter((_, j) => j !== i) }))} />
            </div>
          ))}
          <AddBtn label="Add logo" onClick={() => setH((p) => ({ ...p, marketplaceLogos: [...p.marketplaceLogos, { icon: "", name: "", region: "" }] }))} />
        </Card>

        {/* ─── Regions ─── */}
        <Card title="Regions">
          <Input label="Eyebrow" value={h.regions.eyebrow} onChange={(v) => setH((p) => ({ ...p, regions: { ...p.regions, eyebrow: v } }))} />
          <Input label="Heading" value={h.regions.heading} onChange={(v) => setH((p) => ({ ...p, regions: { ...p.regions, heading: v } }))} />
          <Input label="Description" value={h.regions.description} onChange={(v) => setH((p) => ({ ...p, regions: { ...p.regions, description: v } }))} multiline />
          {h.regionData.map((r, i) => (
            <div key={i} className="border-t border-slate-100 pt-3 space-y-2">
              <div className="flex gap-2 items-end">
                <div className="w-16"><Input label="Flag" value={r.flag} onChange={(v) => { const arr = [...h.regionData]; arr[i] = { ...arr[i], flag: v }; setH((p) => ({ ...p, regionData: arr })); }} /></div>
                <div className="flex-1"><Input label="Name" value={r.name} onChange={(v) => { const arr = [...h.regionData]; arr[i] = { ...arr[i], name: v }; setH((p) => ({ ...p, regionData: arr })); }} /></div>
                <div className="flex-1"><Input label="Users" value={r.users} onChange={(v) => { const arr = [...h.regionData]; arr[i] = { ...arr[i], users: v }; setH((p) => ({ ...p, regionData: arr })); }} /></div>
                <RemoveBtn onClick={() => setH((p) => ({ ...p, regionData: p.regionData.filter((_, j) => j !== i) }))} />
              </div>
              <Input label="Platforms (comma separated)" value={r.platforms.join(", ")} onChange={(v) => { const arr = [...h.regionData]; arr[i] = { ...arr[i], platforms: v.split(",").map((s) => s.trim()).filter(Boolean) }; setH((p) => ({ ...p, regionData: arr })); }} />
            </div>
          ))}
          <AddBtn label="Add region" onClick={() => setH((p) => ({ ...p, regionData: [...p.regionData, { flag: "", name: "", users: "", platforms: [] }] }))} />
        </Card>

        {/* ─── Testimonials ─── */}
        <Card title="Testimonials">
          <Input label="Eyebrow" value={h.proof.eyebrow} onChange={(v) => setH((p) => ({ ...p, proof: { ...p.proof, eyebrow: v } }))} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Heading line 1" value={h.proof.headingLine1} onChange={(v) => setH((p) => ({ ...p, proof: { ...p.proof, headingLine1: v } }))} />
            <Input label="Heading line 2" value={h.proof.headingLine2} onChange={(v) => setH((p) => ({ ...p, proof: { ...p.proof, headingLine2: v } }))} />
          </div>
          {h.testimonials.map((t, i) => (
            <div key={i} className="border-t border-slate-100 pt-3 space-y-2">
              <Input label="Quote" value={t.text} onChange={(v) => { const arr = [...h.testimonials]; arr[i] = { ...arr[i], text: v }; setH((p) => ({ ...p, testimonials: arr })); }} multiline />
              <div className="flex gap-2">
                <div className="flex-1"><Input label="Name" value={t.name} onChange={(v) => { const arr = [...h.testimonials]; arr[i] = { ...arr[i], name: v }; setH((p) => ({ ...p, testimonials: arr })); }} /></div>
                <div className="flex-1"><Input label="Role" value={t.role} onChange={(v) => { const arr = [...h.testimonials]; arr[i] = { ...arr[i], role: v }; setH((p) => ({ ...p, testimonials: arr })); }} /></div>
                <div className="w-16"><Input label="Initials" value={t.init} onChange={(v) => { const arr = [...h.testimonials]; arr[i] = { ...arr[i], init: v }; setH((p) => ({ ...p, testimonials: arr })); }} /></div>
                <RemoveBtn onClick={() => setH((p) => ({ ...p, testimonials: p.testimonials.filter((_, j) => j !== i) }))} />
              </div>
            </div>
          ))}
          <AddBtn label="Add testimonial" onClick={() => setH((p) => ({ ...p, testimonials: [...p.testimonials, { text: "", name: "", role: "", init: "", grad: "linear-gradient(135deg,#6c47ff,#a896ff)" }] }))} />
        </Card>

        {/* ─── Pricing ─── */}
        <Card title="Pricing">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Eyebrow" value={h.pricing.eyebrow} onChange={(v) => setH((p) => ({ ...p, pricing: { ...p.pricing, eyebrow: v } }))} />
            <Input label="Heading" value={h.pricing.heading} onChange={(v) => setH((p) => ({ ...p, pricing: { ...p.pricing, heading: v } }))} />
          </div>
          <Input label="Description" value={h.pricing.description} onChange={(v) => setH((p) => ({ ...p, pricing: { ...p.pricing, description: v } }))} />
          <div className="grid grid-cols-3 gap-3">
            <Input label="Monthly label" value={h.pricing.monthlyLabel} onChange={(v) => setH((p) => ({ ...p, pricing: { ...p.pricing, monthlyLabel: v } }))} />
            <Input label="Annual label" value={h.pricing.annualLabel} onChange={(v) => setH((p) => ({ ...p, pricing: { ...p.pricing, annualLabel: v } }))} />
            <Input label="Save badge" value={h.pricing.saveBadge} onChange={(v) => setH((p) => ({ ...p, pricing: { ...p.pricing, saveBadge: v } }))} />
          </div>
          <span className="text-xs font-medium text-slate-500 block">Plans</span>
          {h.plans.map((plan, i) => (
            <div key={i} className="border-t border-slate-100 pt-3 space-y-2">
              <div className="flex gap-2 items-end">
                <div className="flex-1"><Input label="Tier" value={plan.tier} onChange={(v) => { const arr = [...h.plans]; arr[i] = { ...arr[i], tier: v } as MarketingPlanCms; setH((p) => ({ ...p, plans: arr })); }} /></div>
                <div className="flex-1"><Input label="Description" value={plan.desc} onChange={(v) => { const arr = [...h.plans]; arr[i] = { ...arr[i], desc: v } as MarketingPlanCms; setH((p) => ({ ...p, plans: arr })); }} /></div>
                <div className="flex-1"><Input label="CTA" value={plan.cta} onChange={(v) => { const arr = [...h.plans]; arr[i] = { ...arr[i], cta: v } as MarketingPlanCms; setH((p) => ({ ...p, plans: arr })); }} /></div>
                {!plan.isFree && (
                  <>
                    <div className="w-20"><Input label="Monthly $" value={(plan as { m: number }).m} type="number" onChange={(v) => { const arr = [...h.plans]; arr[i] = { ...arr[i], m: Number(v) || 0 } as MarketingPlanCms; setH((p) => ({ ...p, plans: arr })); }} /></div>
                    <div className="w-20"><Input label="Annual $" value={(plan as { a: number }).a} type="number" onChange={(v) => { const arr = [...h.plans]; arr[i] = { ...arr[i], a: Number(v) || 0 } as MarketingPlanCms; setH((p) => ({ ...p, plans: arr })); }} /></div>
                  </>
                )}
              </div>
              <span className="text-xs text-slate-400 block">Features</span>
              {plan.f.map((feat, fi) => (
                <div key={fi} className="flex gap-2 items-center">
                  <input className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm" value={feat.t} onChange={(e) => {
                    const arr = [...h.plans]; const fs = [...arr[i].f]; fs[fi] = { ...fs[fi], t: e.target.value }; arr[i] = { ...arr[i], f: fs } as MarketingPlanCms; setH((p) => ({ ...p, plans: arr }));
                  }} />
                  <label className="flex items-center gap-1 text-xs text-slate-500">
                    <input type="checkbox" checked={feat.y} onChange={(e) => {
                      const arr = [...h.plans]; const fs = [...arr[i].f]; fs[fi] = { ...fs[fi], y: e.target.checked }; arr[i] = { ...arr[i], f: fs } as MarketingPlanCms; setH((p) => ({ ...p, plans: arr }));
                    }} /> Included
                  </label>
                  <RemoveBtn onClick={() => { const arr = [...h.plans]; arr[i] = { ...arr[i], f: arr[i].f.filter((_, j) => j !== fi) } as MarketingPlanCms; setH((p) => ({ ...p, plans: arr })); }} />
                </div>
              ))}
              <AddBtn label="Add feature" onClick={() => { const arr = [...h.plans]; arr[i] = { ...arr[i], f: [...arr[i].f, { t: "", y: true }] } as MarketingPlanCms; setH((p) => ({ ...p, plans: arr })); }} />
            </div>
          ))}
          <div className="border-t border-slate-100 pt-3">
            <span className="text-xs font-medium text-slate-500 block mb-2">Credit top-ups</span>
            {h.pricing.topUps.map((tu, i) => (
              <div key={i} className="flex gap-2 items-end mb-1">
                <div className="flex-1"><Input label="Credits" value={tu.credits} onChange={(v) => { const arr = [...h.pricing.topUps]; arr[i] = { ...arr[i], credits: v }; setH((p) => ({ ...p, pricing: { ...p.pricing, topUps: arr } })); }} /></div>
                <div className="w-24"><Input label="Price" value={tu.price} onChange={(v) => { const arr = [...h.pricing.topUps]; arr[i] = { ...arr[i], price: v }; setH((p) => ({ ...p, pricing: { ...p.pricing, topUps: arr } })); }} /></div>
                <RemoveBtn onClick={() => setH((p) => ({ ...p, pricing: { ...p.pricing, topUps: p.pricing.topUps.filter((_, j) => j !== i) } }))} />
              </div>
            ))}
            <AddBtn label="Add top-up" onClick={() => setH((p) => ({ ...p, pricing: { ...p.pricing, topUps: [...p.pricing.topUps, { credits: "", price: "" }] } }))} />
          </div>
        </Card>

        {/* ─── Closing CTA ─── */}
        <Card title="Closing CTA">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Heading line 1" value={h.closingCta.headingLine1} onChange={(v) => setH((p) => ({ ...p, closingCta: { ...p.closingCta, headingLine1: v } }))} />
            <Input label="Heading line 2" value={h.closingCta.headingLine2} onChange={(v) => setH((p) => ({ ...p, closingCta: { ...p.closingCta, headingLine2: v } }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Subtitle before logo" value={h.closingCta.subtitleBeforeLogo} onChange={(v) => setH((p) => ({ ...p, closingCta: { ...p.closingCta, subtitleBeforeLogo: v } }))} />
            <Input label="Subtitle after logo" value={h.closingCta.subtitleAfterLogo} onChange={(v) => setH((p) => ({ ...p, closingCta: { ...p.closingCta, subtitleAfterLogo: v } }))} />
          </div>
          <Input label="Input placeholder" value={h.closingCta.inputPlaceholder} onChange={(v) => setH((p) => ({ ...p, closingCta: { ...p.closingCta, inputPlaceholder: v } }))} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Button label" value={h.closingCta.buttonLabel} onChange={(v) => setH((p) => ({ ...p, closingCta: { ...p.closingCta, buttonLabel: v } }))} />
            <Input label="Button href" value={h.closingCta.buttonHref} onChange={(v) => setH((p) => ({ ...p, closingCta: { ...p.closingCta, buttonHref: v } }))} />
          </div>
          <div>
            <span className="text-xs font-medium text-slate-500 block mb-1">Footer items</span>
            {h.closingCta.footItems.map((item, i) => (
              <div key={i} className="flex gap-2 mb-1">
                <input className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm" value={item} onChange={(e) => {
                  const arr = [...h.closingCta.footItems]; arr[i] = e.target.value;
                  setH((p) => ({ ...p, closingCta: { ...p.closingCta, footItems: arr } }));
                }} />
                <RemoveBtn onClick={() => setH((p) => ({ ...p, closingCta: { ...p.closingCta, footItems: p.closingCta.footItems.filter((_, j) => j !== i) } }))} />
              </div>
            ))}
            <AddBtn label="Add item" onClick={() => setH((p) => ({ ...p, closingCta: { ...p.closingCta, footItems: [...p.closingCta.footItems, ""] } }))} />
          </div>
        </Card>

        {/* ─── Sub-pages ─── */}
        <Card title="Sub-Pages">
          {MARKETING_PAGE_SLUGS.map((slug) => {
            const p = cms.pages[slug];
            return (
              <div key={slug} className="border-t border-slate-100 pt-3 space-y-2 first:border-0 first:pt-0">
                <span className="text-xs font-semibold text-indigo-600">{SLUG_LABELS[slug]}</span>
                <Input label="Eyebrow" value={p.eyebrow} onChange={(v) => setPage(slug, { eyebrow: v })} />
                <Input label="Heading" value={p.heading} onChange={(v) => setPage(slug, { heading: v })} />
                <Input label="Description" value={p.description} onChange={(v) => setPage(slug, { description: v })} multiline />
              </div>
            );
          })}
        </Card>

      </div>

      {/* Sticky save bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur border-t border-slate-200 py-3 px-6 flex justify-end z-50">
        <button
          onClick={save}
          disabled={saving}
          className="px-6 py-2.5 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
        >
          {saving ? "Saving..." : "Save all changes"}
        </button>
      </div>
    </div>
  );
}

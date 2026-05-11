"use client";

import { useCallback, useRef, useState } from "react";
import { notify } from "@/lib/notify";
import { messageFromApi } from "@/lib/errors";

type ApiFetch = (url: string, init?: RequestInit) => Promise<Response>;

const CTA_OPTIONS = [
  { value: "", label: "Select CTA..." },
  { value: "LEARN_MORE", label: "Learn More" },
  { value: "SHOP_NOW", label: "Shop Now" },
  { value: "SIGN_UP", label: "Sign Up" },
  { value: "BOOK_NOW", label: "Book Now" },
  { value: "CONTACT_US", label: "Contact Us" },
  { value: "GET_QUOTE", label: "Get Quote" },
  { value: "DOWNLOAD", label: "Download" },
  { value: "WATCH_MORE", label: "Watch More" },
  { value: "APPLY_NOW", label: "Apply Now" },
  { value: "SUBSCRIBE", label: "Subscribe" },
];

const MAX_IMAGE_SIZE_MB = 30;
const VALID_IMAGE_TYPES = ["image/jpeg", "image/png", "image/gif"];
const VALID_VIDEO_TYPES = ["video/mp4", "video/quicktime"];
const META_ASPECT_RATIOS = {
  feed: { min: 1.91, max: 1, label: "Feed (1.91:1 to 1:1)" },
  story: { min: 0.5625, max: 0.5625, label: "Story/Reels (9:16)" },
  square: { min: 1, max: 1, label: "Square (1:1)" },
};

interface ValidationResult {
  valid: boolean;
  warnings: string[];
  errors: string[];
}

function validateImage(file: File): ValidationResult {
  const warnings: string[] = [];
  const errors: string[] = [];

  if (!VALID_IMAGE_TYPES.includes(file.type)) {
    errors.push(`Invalid type: ${file.type}. Use JPEG, PNG, or GIF.`);
  }

  const sizeMB = file.size / (1024 * 1024);
  if (sizeMB > MAX_IMAGE_SIZE_MB) {
    errors.push(`File too large (${sizeMB.toFixed(1)}MB). Maximum is ${MAX_IMAGE_SIZE_MB}MB.`);
  }

  return { valid: errors.length === 0, warnings, errors };
}

export function AdCreativeEditor({
  adSetId,
  apiFetch,
  onSaved,
}: {
  adSetId: string;
  apiFetch: ApiFetch;
  onSaved: () => void;
}) {
  const [headline, setHeadline] = useState("");
  const [body, setBody] = useState("");
  const [cta, setCta] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageValidation, setImageValidation] = useState<ValidationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateImage(file);
    setImageValidation(validation);

    if (validation.valid) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    } else {
      setImageFile(null);
      setImagePreview(null);
    }
  }, []);

  const clearImage = useCallback(() => {
    setImageFile(null);
    setImagePreview(null);
    setImageValidation(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  const submit = async () => {
    if (!headline.trim()) {
      notify.error("Headline is required");
      return;
    }
    if (!destinationUrl.trim()) {
      notify.error("Destination URL is required");
      return;
    }
    try {
      new URL(destinationUrl);
    } catch {
      notify.error("Invalid destination URL");
      return;
    }

    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        adSetId,
        headline: headline.trim(),
        body: body.trim(),
        cta: cta || undefined,
        destinationUrl: destinationUrl.trim(),
      };

      if (imageFile) {
        const base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = reader.result as string;
            resolve(result.split(",")[1]);
          };
          reader.readAsDataURL(imageFile);
        });
        payload.imageData = base64;
        payload.imageFilename = imageFile.name;
      }

      const res = await apiFetch("/api/social/ads/creatives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        notify.success("Ad created");
        setHeadline("");
        setBody("");
        setCta("");
        setDestinationUrl("");
        clearImage();
        onSaved();
      } else {
        const err = await res.json().catch(() => ({}));
        notify.error(messageFromApi(res.status, typeof err.error === "string" ? err.error : null));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 space-y-3">
      <p className="text-sm font-semibold text-slate-700">New ad creative</p>

      {/* Image upload */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-600">Creative Image (optional)</label>
        <div className="flex items-start gap-3">
          {imagePreview ? (
            <div className="relative">
              <img
                src={imagePreview}
                alt="Preview"
                className="w-24 h-24 object-cover rounded-lg border border-slate-200"
              />
              <button
                type="button"
                onClick={clearImage}
                className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full text-xs hover:bg-red-600"
              >
                ×
              </button>
            </div>
          ) : (
            <label className="flex flex-col items-center justify-center w-24 h-24 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-indigo-400 hover:bg-indigo-50/50 transition-colors">
              <svg className="w-6 h-6 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-[10px] text-slate-500 mt-1">Upload</span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/gif"
                onChange={handleImageSelect}
                className="hidden"
              />
            </label>
          )}
          <div className="flex-1 text-xs text-slate-500 space-y-1">
            <p>Recommended: 1080×1080px (1:1) or 1200×628px (1.91:1)</p>
            <p>Max {MAX_IMAGE_SIZE_MB}MB, JPEG/PNG/GIF</p>
            {imageValidation?.warnings.map((w, i) => (
              <p key={i} className="text-amber-600">⚠ {w}</p>
            ))}
            {imageValidation?.errors.map((e, i) => (
              <p key={i} className="text-red-600">✕ {e}</p>
            ))}
          </div>
        </div>
      </div>

      {/* Text fields */}
      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">Headline *</label>
        <input
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          placeholder="Your attention-grabbing headline"
          maxLength={40}
          className="w-full text-sm border border-slate-300 rounded px-2 py-1.5"
        />
        <p className="text-[10px] text-slate-400 mt-0.5">{headline.length}/40 characters</p>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600 mb-1">Primary text</label>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Describe your product or offer..."
          rows={2}
          maxLength={125}
          className="w-full text-sm border border-slate-300 rounded px-2 py-1.5"
        />
        <p className="text-[10px] text-slate-400 mt-0.5">{body.length}/125 characters (recommended)</p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Call to action</label>
          <select
            value={cta}
            onChange={(e) => setCta(e.target.value)}
            className="w-full text-sm border border-slate-300 rounded px-2 py-1.5"
          >
            {CTA_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Destination URL *</label>
          <input
            value={destinationUrl}
            onChange={(e) => setDestinationUrl(e.target.value)}
            placeholder="https://example.com/landing"
            type="url"
            className="w-full text-sm border border-slate-300 rounded px-2 py-1.5"
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        <p className="text-[10px] text-slate-400">* Required fields</p>
        <button
          type="button"
          disabled={busy || !headline.trim() || !destinationUrl.trim()}
          onClick={submit}
          className="text-xs px-4 py-2 bg-indigo-600 text-white rounded-lg disabled:opacity-50 hover:bg-indigo-700 transition-colors"
        >
          {busy ? "Creating..." : "Add ad"}
        </button>
      </div>
    </div>
  );
}

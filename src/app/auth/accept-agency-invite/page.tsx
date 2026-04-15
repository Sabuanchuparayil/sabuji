"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { validatePassword, PASSWORD_REQUIREMENTS_SUMMARY } from "@/lib/passwordValidation";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { messageFromApi } from "@/lib/errors";
import { useAuthBranding } from "@/components/providers/AuthBrandingProvider";
import { normalizeExternalImageUrlForDisplay } from "@/lib/external-image-url";

function AcceptAgencyInviteContent() {
  const brand = useAuthBranding();
  const logoSrc =
    normalizeExternalImageUrlForDisplay(brand.logoUrl ?? "") ||
    brand.logoUrl?.trim() ||
    "/sabuji-icon.png";
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");
  const [invite, setInvite] = useState<{ email: string; agencyRole: string } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    if (!token) {
      setError("Missing invite token");
      return;
    }
    fetch(`/api/agency/invites/${token}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((data) => {
        setInvite({ email: data.email, agencyRole: data.agencyRole });
        setEmail(data.email || "");
      })
      .catch(() => setError("Invalid or expired invite"));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      setError(pwCheck.message ?? "Invalid password");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/agency/invites/${token}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(messageFromApi(res.status, data?.error));
        return;
      }
      router.push("/auth/login?callbackUrl=" + encodeURIComponent(data.redirectUrl || "/dashboard"));
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">Missing invite link.</p>
      </div>
    );
  }

  if (error && !invite) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-red-600">{error}</p>
      </div>
    );
  }

  const roleLabel = invite?.agencyRole?.replace("AGENCY_", "").replace("_", " ") ?? "";

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
      <Link href="/" prefetch={false} className="flex items-center gap-3 mb-6">
        <img src={logoSrc} alt={brand.name} className="h-10 w-10 rounded-xl shadow-md object-contain" />
        <span className="text-xl font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">{brand.name}</span>
      </Link>
      <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Join the partner team</h1>
        <p className="text-gray-600 mb-2">You’ve been invited as <span className="font-medium capitalize">{roleLabel.toLowerCase()}</span>.</p>
        <p className="text-gray-600 mb-6">Create your account to access the dashboard.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg">{error}</div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-gray-50"
              required
              readOnly
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
            <p className="text-xs text-slate-500 mb-1.5">{PASSWORD_REQUIREMENTS_SUMMARY}</p>
            <PasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="px-3 py-2"
              required
              minLength={8}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Creating account…" : "Accept & sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function AcceptAgencyInvitePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">Loading…</p>
      </div>
    }>
      <AcceptAgencyInviteContent />
    </Suspense>
  );
}

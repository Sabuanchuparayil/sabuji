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

function AcceptInviteContent() {
  const brand = useAuthBranding();
  const logoSrc =
    normalizeExternalImageUrlForDisplay(brand.logoUrl ?? "") ||
    brand.logoUrl?.trim() ||
    "/sabuji-icon.png";
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token");
  const [invite, setInvite] = useState<{ email: string; role: string; clientName: string } | null>(null);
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
    fetch(`/api/invites/${token}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((data) => {
        setInvite({ email: data.email, role: data.role, clientName: data.clientName });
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
      const res = await fetch(`/api/invites/${token}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(messageFromApi(res.status, data?.error));
        return;
      }
      router.push("/auth/login?callbackUrl=" + encodeURIComponent(data.redirectUrl || "/portal"));
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gray-50 p-4">
        <p className="text-gray-600">Missing invite link. Ask your admin for a new invitation.</p>
        <Link href="/auth/login" className="text-indigo-600 hover:underline font-medium">Sign in</Link>
      </div>
    );
  }

  if (error && !invite) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-gray-50 p-4 text-center max-w-md mx-auto">
        <p className="text-red-600">{error}</p>
        <p className="text-gray-600 text-sm">If your invite expired, request a new one from your agency admin.</p>
        <div className="flex gap-4">
          <Link href="/auth/login" className="text-indigo-600 hover:underline font-medium">Sign in</Link>
          <Link href="/" prefetch={false} className="text-gray-500 hover:underline text-sm">Home</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-4">
      <Link href="/" prefetch={false} className="flex items-center gap-3 mb-6">
        <img src={logoSrc} alt={brand.name} className="h-10 w-10 rounded-xl shadow-md object-contain" />
        <span className="text-xl font-extrabold bg-gradient-to-r from-indigo-700 to-violet-600 bg-clip-text text-transparent font-brand">{brand.name}</span>
      </Link>
      <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Join {invite?.clientName}</h1>
        <p className="text-gray-600 mb-6">Create your account to access the Brand Portal.</p>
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
            <p className="text-xs text-gray-500 mt-1">Must match the invited email.</p>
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

export default function AcceptInvitePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <p className="text-gray-600">Loading…</p>
      </div>
    }>
      <AcceptInviteContent />
    </Suspense>
  );
}

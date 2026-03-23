import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { PricingContent } from "./PricingContent";

export const metadata = {
  title: "Plans & Pricing — Sabuji",
  description: "Plans and pricing for the Sabuji platform. Self-service subscriptions, no long-term contracts.",
};

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50">
      <header className="border-b border-slate-200/80 bg-white/70 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <Image
              src="/futureglob-logo.png"
              alt="Futureglob"
              width={140}
              height={32}
              className="h-8 w-auto"
            />
            <span className="text-xl font-bold text-slate-800 font-brand">Sabuji</span>
          </Link>
          <nav className="flex items-center gap-6 text-sm text-slate-600 font-medium">
            <Link href="/#pulse-check" className="hover:text-slate-900 transition-colors">How It Works</Link>
            <Link href="/#features" className="hover:text-slate-900 transition-colors">Features</Link>
            <Link href="/auth/login" className="hover:text-slate-900 transition-colors">Sign in</Link>
            <Link href="/auth/signup" className="px-4 py-2 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 transition-colors shadow-sm">
              Start free
            </Link>
          </nav>
        </div>
      </header>

      <section className="max-w-5xl mx-auto px-6 py-16">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">Plans &amp; Pricing</h1>
          <p className="text-slate-600">
            Choose the plan that fits your growth. Self-service subscriptions, no long-term contracts.
          </p>
        </div>
        <Suspense fallback={<div className="text-center py-16 text-slate-500">Loading plans…</div>}>
          <PricingContent />
        </Suspense>
      </section>

      <footer className="border-t border-slate-200/80 bg-slate-50 py-6">
        <div className="max-w-5xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2">
            <Image src="/futureglob-logo.png" alt="Futureglob" width={100} height={24} className="h-5 w-auto opacity-60" />
            <span className="text-sm font-bold text-slate-400 font-brand">Sabuji</span>
          </Link>
          <div className="flex items-center gap-6 text-sm text-slate-400">
            <Link href="/#features" className="hover:text-slate-600 transition-colors">Features</Link>
            <Link href="/portal/login" className="hover:text-slate-600 transition-colors">Brand Portal</Link>
            <span>&copy; {new Date().getFullYear()} Futureglob</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

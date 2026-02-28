import Link from "next/link";
import Image from "next/image";

const pulseSteps = [
  { step: "01", title: "Brand Profile", desc: "Tell us about your business, goals, and target audience." },
  { step: "02", title: "Channel Connect", desc: "Link your website URL and all your social accounts." },
  { step: "03", title: "Web Presence Scan", desc: "We crawl and analyze your website — SEO, meta tags, content quality." },
  { step: "04", title: "Social Snapshot", desc: "We pull real-time metrics from every connected channel." },
  { step: "05", title: "Pulse Analysis", desc: "AI processes everything and identifies strengths, gaps, and opportunities." },
  { step: "06", title: "Presence Score", desc: "Your digital health, scored 0–100. One number. Full clarity." },
];

const features = [
  {
    title: "Presence Score",
    desc: "One number. All your channels. Website, SEO, and every social platform unified into a single score. Know where you stand instantly.",
    color: "indigo",
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    title: "Brand Voice DNA",
    desc: "AI auto-extracts your unique voice archetype, tone, vocabulary, and writing style from existing content. Every piece of content stays on-brand.",
    color: "emerald",
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
      </svg>
    ),
  },
  {
    title: "Intelligence Brief",
    desc: "Competitive SWOT analysis, audience insights, channel opportunities, and quick wins — generated from your actual data and market position.",
    color: "violet",
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
      </svg>
    ),
  },
  {
    title: "90-Day Strategy Engine",
    desc: "Focused AI-driven discovery sessions produce actionable marketing strategies with content pillars, platform tactics, and milestone tracking.",
    color: "amber",
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
      </svg>
    ),
  },
  {
    title: "Creative Studio",
    desc: "Content calendar, creative assets, and brand vault — all in one place. Manage approvals, schedule posts, and keep every asset organized.",
    color: "rose",
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    title: "Multi-brand Architecture",
    desc: "Manage 1 brand or 100. Full data isolation, role-based access, dedicated portals, and Mission Control for your entire portfolio.",
    color: "sky",
    icon: (
      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
      </svg>
    ),
  },
];

const colorMap: Record<string, { bg: string; text: string }> = {
  indigo: { bg: "bg-indigo-100", text: "text-indigo-600" },
  emerald: { bg: "bg-emerald-100", text: "text-emerald-600" },
  violet: { bg: "bg-violet-100", text: "text-violet-600" },
  amber: { bg: "bg-amber-100", text: "text-amber-600" },
  rose: { bg: "bg-rose-100", text: "text-rose-600" },
  sky: { bg: "bg-sky-100", text: "text-sky-600" },
};

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50">
      {/* Header */}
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
          <nav className="hidden md:flex items-center gap-6 text-sm text-slate-600 font-medium">
            <a href="#pulse-check" className="hover:text-slate-900 transition-colors">How It Works</a>
            <a href="#features" className="hover:text-slate-900 transition-colors">Features</a>
            <Link href="/pricing" className="hover:text-slate-900 transition-colors">Pricing</Link>
          </nav>
          <nav className="flex items-center gap-3">
            <Link
              href="/auth/login"
              className="text-sm text-slate-600 hover:text-slate-900 font-medium transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/auth/signup"
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors shadow-sm"
            >
              Start free
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-6 py-20 md:py-28">
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-full mb-6 border border-indigo-100">
            <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-pulse"></span>
            Digital Presence Intelligence Platform
          </div>
          <h1 className="text-4xl md:text-6xl font-bold text-slate-900 tracking-tight mb-6 leading-[1.1]">
            Your entire digital presence.{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">
              One pulse.
            </span>
          </h1>
          <p className="text-lg md:text-xl text-slate-600 mb-4 max-w-2xl mx-auto leading-relaxed">
            Sabuji connects your website, social channels, and SEO into a single
            intelligent dashboard. Know where you stand. Know where to grow.
          </p>
          <p className="text-sm text-emerald-600 font-medium mb-8">Free Pulse Check &middot; No credit card required &middot; Results in 30 seconds</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link
              href="/auth/signup"
              className="inline-flex px-8 py-3.5 bg-indigo-600 text-white rounded-xl font-semibold hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 transition-all text-base"
            >
              Get your Pulse Check
            </Link>
            <a
              href="#pulse-check"
              className="inline-flex px-8 py-3.5 border-2 border-slate-200 text-slate-700 rounded-xl font-semibold hover:border-slate-300 hover:bg-slate-50 transition-all text-base"
            >
              See how it works
            </a>
          </div>
        </div>

        {/* Hero visual */}
        <div className="mt-16 relative rounded-2xl overflow-hidden shadow-2xl border border-slate-200/80 aspect-video max-w-4xl mx-auto bg-gradient-to-br from-indigo-50 to-violet-50">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <div className="relative w-40 h-40 mx-auto mb-6">
                <div className="absolute inset-0 rounded-full border-4 border-indigo-200 animate-pulse"></div>
                <div className="absolute inset-3 rounded-full border-4 border-indigo-300"></div>
                <div className="absolute inset-6 rounded-full bg-gradient-to-br from-indigo-500 to-violet-500 flex items-center justify-center">
                  <span className="text-white text-3xl font-bold font-brand">87</span>
                </div>
              </div>
              <p className="text-sm font-semibold text-indigo-600 tracking-wide uppercase">Presence Score</p>
              <p className="text-xs text-slate-500 mt-1">Your digital health at a glance</p>
            </div>
          </div>
          {/* Pulse line decoration */}
          <svg className="absolute bottom-0 left-0 w-full h-24 opacity-20" viewBox="0 0 1200 100" preserveAspectRatio="none">
            <path d="M0,50 Q150,10 300,50 T600,50 T900,50 T1200,50" fill="none" stroke="#4f46e5" strokeWidth="2" />
            <path d="M0,60 L200,60 L230,20 L260,80 L290,40 L320,60 L1200,60" fill="none" stroke="#4f46e5" strokeWidth="3" />
          </svg>
        </div>
      </section>

      {/* Pulse Check Steps */}
      <section id="pulse-check" className="border-t border-slate-200/80 bg-white py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-50 text-emerald-700 text-xs font-semibold rounded-full mb-4 border border-emerald-100">
              How It Works
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-3">
              What is a Pulse Check?
            </h2>
            <p className="text-slate-500 max-w-xl mx-auto text-lg">
              In 6 steps, Sabuji captures your entire digital footprint and gives
              you a single Presence Score.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pulseSteps.map((s) => (
              <div
                key={s.step}
                className="relative bg-gradient-to-br from-slate-50 to-white rounded-2xl p-7 border border-slate-200/80 hover:shadow-md transition-shadow group"
              >
                <span className="text-5xl font-black text-slate-100 absolute top-4 right-5 group-hover:text-indigo-100 transition-colors">
                  {s.step}
                </span>
                <h3 className="font-semibold text-slate-900 mb-2 text-lg relative">
                  {s.title}
                </h3>
                <p className="text-slate-600 text-sm leading-relaxed relative">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-violet-50 text-violet-700 text-xs font-semibold rounded-full mb-4 border border-violet-100">
              Platform Capabilities
            </div>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-3">
              Everything you need in one place
            </h2>
            <p className="text-slate-500 max-w-xl mx-auto text-lg">
              From auditing your digital presence to publishing AI-powered content
              — Sabuji is your complete digital partner.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((f) => {
              const c = colorMap[f.color];
              return (
                <div
                  key={f.title}
                  className="bg-gradient-to-br from-slate-50 to-white rounded-2xl p-7 border border-slate-200/80 hover:shadow-md transition-shadow"
                >
                  <div className={`w-12 h-12 rounded-xl ${c.bg} ${c.text} flex items-center justify-center mb-5`}>
                    {f.icon}
                  </div>
                  <h3 className="font-semibold text-slate-900 mb-2 text-lg">
                    {f.title}
                  </h3>
                  <p className="text-slate-600 text-sm leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Two-path CTA */}
      <section className="border-t border-slate-200/80 bg-white py-20">
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-3">
              Ready to see your digital pulse?
            </h2>
            <p className="text-slate-500 text-lg">
              Whether you manage your own brand or many — Sabuji adapts to you.
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white p-8 text-center hover:border-indigo-300 transition-colors">
              <div className="w-14 h-14 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-5">
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <h3 className="font-semibold text-slate-900 text-lg mb-2">I want to check my digital pulse</h3>
              <p className="text-slate-600 text-sm mb-6">
                Get your Presence Score and see where you stand digitally.
              </p>
              <Link
                href="/auth/signup"
                className="inline-flex px-6 py-3 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 transition-all"
              >
                Get started free
              </Link>
            </div>
            <div className="rounded-2xl border-2 border-violet-200 bg-gradient-to-br from-violet-50 to-white p-8 text-center hover:border-violet-300 transition-colors">
              <div className="w-14 h-14 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center mx-auto mb-5">
                <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <h3 className="font-semibold text-slate-900 text-lg mb-2">I manage multiple brands</h3>
              <p className="text-slate-600 text-sm mb-6">
                Manage all your brands from one platform with full isolation.
              </p>
              <Link
                href="/auth/login"
                className="inline-flex px-6 py-3 bg-violet-600 text-white rounded-xl font-medium hover:bg-violet-700 shadow-lg shadow-violet-500/25 transition-all"
              >
                Partner sign in
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-slate-50 py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Image
              src="/futureglob-logo.png"
              alt="Futureglob"
              width={100}
              height={24}
              className="h-5 w-auto opacity-60"
            />
            <span className="text-sm font-bold text-slate-400 font-brand">
              Sabuji
            </span>
            <span className="text-xs text-slate-300 ml-1">
              The Digital Pulse Glob
            </span>
          </div>
          <div className="flex items-center gap-6 text-sm text-slate-400">
            <Link href="/portal/login" className="hover:text-slate-600 transition-colors">
              Brand Portal
            </Link>
            <Link href="/auth/admin-login" className="hover:text-slate-600 transition-colors">
              Admin
            </Link>
            <span>&copy; {new Date().getFullYear()} Futureglob</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

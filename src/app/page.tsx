import Link from "next/link";
import Image from "next/image";

export default function Home() {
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
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-6 py-20 md:py-28">
        <div className="grid md:grid-cols-2 gap-14 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-full mb-6 border border-indigo-100">
              <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
              Multi-tenant platform for agencies
            </div>
            <h1 className="text-4xl md:text-5xl font-bold text-slate-900 tracking-tight mb-6 leading-[1.15]">
              Social media management,{" "}
              <span className="text-indigo-600">built for agencies</span>
            </h1>
            <p className="text-lg text-slate-600 mb-8 max-w-lg leading-relaxed">
              Onboard clients, run AI-driven strategy, and manage content across
              platforms — all with clear data isolation and room to scale.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/auth/login"
                className="inline-flex px-6 py-3 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 transition-all"
              >
                Agency sign in
              </Link>
              <Link
                href="/portal/login"
                className="inline-flex px-6 py-3 border-2 border-slate-200 text-slate-700 rounded-xl font-medium hover:border-slate-300 hover:bg-slate-50 transition-all"
              >
                Client portal
              </Link>
            </div>
          </div>
          <div className="relative rounded-2xl overflow-hidden shadow-xl border border-slate-200/80 aspect-video bg-slate-100">
            <Image
              src="/images/placeholder-hero.svg"
              alt="Dashboard preview"
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 50vw"
              priority
            />
          </div>
        </div>
      </section>

      <section className="border-t border-slate-200/80 bg-white py-20">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-slate-900 mb-3">
              Why agencies choose Sabuji
            </h2>
            <p className="text-slate-500 max-w-xl mx-auto">
              Everything you need to manage multiple clients, generate AI-powered content,
              and scale your agency operations.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-gradient-to-br from-slate-50 to-white rounded-2xl p-7 border border-slate-200/80 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center mb-5">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <h3 className="font-semibold text-slate-900 mb-2 text-lg">
                Agency-first architecture
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Platform admins onboard agencies; agencies onboard clients. Data is
                fully isolated per agency with role-based access control.
              </p>
            </div>
            <div className="bg-gradient-to-br from-slate-50 to-white rounded-2xl p-7 border border-slate-200/80 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-5">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <h3 className="font-semibold text-slate-900 mb-2 text-lg">
                AI strategy & content
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Generate marketing strategies and content per client with AI.
                Plan with a calendar view and clear workflow stages.
              </p>
            </div>
            <div className="bg-gradient-to-br from-slate-50 to-white rounded-2xl p-7 border border-slate-200/80 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center mb-5">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <h3 className="font-semibold text-slate-900 mb-2 text-lg">
                Client portal
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Clients complete requirements, social handles, and brand assets
                in a dedicated self-service portal.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-20">
        <div className="rounded-2xl overflow-hidden border border-slate-200/80 shadow-lg bg-slate-100 aspect-video max-h-[400px] relative">
          <Image
            src="/images/placeholder-hero.svg"
            alt="Product overview"
            fill
            className="object-cover"
            sizes="100vw"
          />
        </div>
      </section>

      <footer className="border-t border-slate-200/80 bg-white py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Image
              src="/futureglob-logo.png"
              alt="Futureglob"
              width={100}
              height={24}
              className="h-5 w-auto opacity-60"
            />
            <span className="text-sm font-bold text-slate-400 font-brand">Sabuji</span>
          </div>
          <div className="flex items-center gap-6 text-sm text-slate-400">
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

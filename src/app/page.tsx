import Link from "next/link";
import Image from "next/image";

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50">
      <header className="border-b border-slate-200/80 bg-white/70 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/futureglob-logo.png"
              alt="Futureglob"
              width={140}
              height={32}
              className="h-8 w-auto"
            />
            <span className="text-xl font-semibold text-slate-800 hidden sm:inline">Sabuji by Futureglob</span>
          </Link>
          <nav className="flex items-center gap-4">
            <Link
              href="/auth/login"
              className="text-slate-600 hover:text-slate-900 font-medium"
            >
              Agency Login
            </Link>
            <Link
              href="/portal/login"
              className="text-slate-600 hover:text-slate-900 font-medium"
            >
              Client Portal
            </Link>
            <Link
              href="/auth/admin-login"
              className="text-slate-600 hover:text-slate-900 font-medium"
            >
              Admin
            </Link>
            <Link
              href="/auth/signup"
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700"
            >
              Sign up
            </Link>
          </nav>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-6 py-16 md:py-24">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div>
            <h1 className="text-4xl md:text-5xl font-bold text-slate-900 tracking-tight mb-6">
              Multi-tenant social media management for agencies
            </h1>
            <p className="text-lg text-slate-600 mb-8 max-w-lg">
              Sabuji by Futureglob lets agencies onboard clients, run AI-driven strategy, and
              manage content—all with clear data isolation and room to scale with
              credits and subscriptions.
            </p>
            <div className="flex flex-wrap gap-4">
              <Link
                href="/auth/login"
                className="inline-flex px-6 py-3 bg-indigo-600 text-white rounded-xl font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25"
              >
                Agency Login
              </Link>
              <Link
                href="/portal/login"
                className="inline-flex px-6 py-3 border-2 border-slate-300 text-slate-700 rounded-xl font-medium hover:border-slate-400 hover:bg-slate-50"
              >
                Client Portal
              </Link>
              <Link
                href="/auth/admin-login"
                className="inline-flex px-6 py-3 border-2 border-slate-300 text-slate-700 rounded-xl font-medium hover:border-slate-400 hover:bg-slate-50"
              >
                Admin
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

      <section className="border-t border-slate-200/80 bg-slate-50/50 py-16">
        <div className="max-w-6xl mx-auto px-6">
          <h2 className="text-2xl font-bold text-slate-900 mb-10 text-center">
            Why Sabuji by Futureglob
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center text-xl font-bold mb-4">
                1
              </div>
              <h3 className="font-semibold text-slate-900 mb-2">
                Agency-first
              </h3>
              <p className="text-slate-600 text-sm">
                Platform admin onboard agencies; agencies onboard clients. Data is
                isolated per agency.
              </p>
            </div>
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center text-xl font-bold mb-4">
                2
              </div>
              <h3 className="font-semibold text-slate-900 mb-2">
                AI strategy & content
              </h3>
              <p className="text-slate-600 text-sm">
                Generate strategies and content per client with a clear workflow
                and calendar.
              </p>
            </div>
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200/80">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center text-xl font-bold mb-4">
                3
              </div>
              <h3 className="font-semibold text-slate-900 mb-2">
                Client portal
              </h3>
              <p className="text-slate-600 text-sm">
                Clients complete requirements, social handles, and brand assets in
                one place.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 py-16">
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

      <footer className="border-t border-slate-200/80 py-8">
        <div className="max-w-6xl mx-auto px-6 text-center text-slate-500 text-sm">
          Sabuji by Futureglob — Multi-tenant social media management for agencies
        </div>
      </footer>
    </main>
  );
}

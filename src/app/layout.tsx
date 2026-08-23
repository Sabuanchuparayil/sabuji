import type { Metadata, Viewport } from "next";
import { CANONICAL_SITE_ORIGIN } from "@sabuji/shared";
import "./globals.css";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { CsrfProvider } from "@/components/providers/CsrfProvider";
import { LocaleProvider } from "@/components/providers/LocaleProvider";
import { WebVitalsReporter } from "@/components/analytics/WebVitalsReporter";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { PwaRegister } from "@/components/PwaRegister";
import { getServerBranding } from "@/lib/server-branding";

export async function generateMetadata(): Promise<Metadata> {
  const b = await getServerBranding();
  const subtitle = b.tagline?.trim() || "The Digital Pulse Platform";
  return {
    metadataBase: new URL(CANONICAL_SITE_ORIGIN),
    title: `${b.name} — ${subtitle}`,
    description:
      b.tagline ||
      "Digital Presence Intelligence Platform — capture, monitor, and grow your entire digital presence in one place.",
    icons: b.faviconUrl
      ? { icon: b.faviconUrl }
      : { icon: "/sabuji-icon.png" },
    openGraph: {
      title: `${b.name} — ${subtitle}`,
      description: b.tagline || undefined,
    },
    manifest: "/manifest.json",
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: b.name,
    },
  };
}

export const viewport: Viewport = {
  themeColor: "#4f46e5",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const b = await getServerBranding();
  const primary =
    b.primaryColor && /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/.test(b.primaryColor)
      ? b.primaryColor
      : undefined;

  return (
    <html
      lang="en"
      dir="ltr"
      suppressHydrationWarning
      style={primary ? ({ ["--brand-primary" as string]: primary } as React.CSSProperties) : undefined}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('sabuji_theme')||localStorage.getItem('sabuji-theme');var dark=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme:dark)').matches);var r=document.documentElement;r.classList.toggle('dark',dark);r.classList.toggle('light',!dark);r.style.colorScheme=dark?'dark':'light';var loc=localStorage.getItem('sabuji-locale');var langs=['en','ar','hi','ur','bn','ta','te','ml'];if(loc&&langs.indexOf(loc)>=0){r.lang=loc;r.dir=(loc==='ar'||loc==='ur')?'rtl':'ltr'}}catch(e){}})()`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLM site info" />
        <link rel="alternate" type="application/json" href="/.well-known/ai-plugin.json" title="AI plugin manifest" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#4f46e5" />
        <meta name="mobile-web-app-capable" content="yes" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Amaranth:ital,wght@0,400;0,700;1,400;1,700&display=swap"
          rel="stylesheet"
        />
        {/* Non-Latin script fonts: loaded async to avoid blocking initial render */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Sans+Bengali:wght@400;500;600;700&family=Noto+Sans+Tamil:wght@400;500;600;700&family=Noto+Sans+Telugu:wght@400;500;600;700&family=Noto+Sans+Malayalam:wght@400;500;600;700&family=Noto+Nastaliq+Urdu:wght@400;500;600;700&display=swap';document.head.appendChild(l)})()`,
          }}
        />
      </head>
      <body suppressHydrationWarning>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-indigo-600 focus:text-white focus:rounded-lg"
        >
          Skip to main content
        </a>
        <SessionProvider>
          <LocaleProvider>
            <CsrfProvider>
              <main id="main-content" tabIndex={-1}>
                {children}
              </main>
            </CsrfProvider>
          </LocaleProvider>
          <WebVitalsReporter />
          <GoogleAnalytics />
          <PwaRegister />
        </SessionProvider>
      </body>
    </html>
  );
}

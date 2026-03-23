import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { CsrfProvider } from "@/components/providers/CsrfProvider";
import { LocaleProvider } from "@/components/providers/LocaleProvider";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "Sabuji — The Digital Pulse Glob",
  description: "Digital Presence Intelligence Platform — capture, monitor, and grow your entire digital presence in one place.",
  icons: {
    icon: "/futureglob-logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Amaranth:ital,wght@0,400;0,700;1,400;1,700&family=Noto+Sans+Arabic:wght@400;500;600;700&family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Noto+Sans+Bengali:wght@400;500;600;700&family=Noto+Sans+Tamil:wght@400;500;600;700&family=Noto+Sans+Telugu:wght@400;500;600;700&family=Noto+Sans+Malayalam:wght@400;500;600;700&family=Noto+Nastaliq+Urdu:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-indigo-600 focus:text-white focus:rounded-lg">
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
          <Toaster
            position="top-right"
            closeButton
            richColors
            duration={4000}
            toastOptions={{
              className: 'text-sm',
              style: { maxWidth: '420px' },
            }}
          />
        </SessionProvider>
      </body>
    </html>
  );
}

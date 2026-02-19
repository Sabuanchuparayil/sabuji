import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { CsrfProvider } from "@/components/providers/CsrfProvider";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "Sabuji — Social Media Management",
  description: "Multi-tenant social media management for agencies",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Amaranth:ital,wght@0,400;0,700;1,400;1,700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <SessionProvider>
          <CsrfProvider>
            {children}
          </CsrfProvider>
          <Toaster position="top-right" />
        </SessionProvider>
      </body>
    </html>
  );
}

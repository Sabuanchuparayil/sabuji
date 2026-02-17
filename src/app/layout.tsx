import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "@/components/providers/SessionProvider";
import { CsrfProvider } from "@/components/providers/CsrfProvider";
import { Toaster } from "sonner";

export const metadata: Metadata = {
  title: "Sabuji by Futureglob",
  description: "Multi-tenant social media management for agencies — by Futureglob",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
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

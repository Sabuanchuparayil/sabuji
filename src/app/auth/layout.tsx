import { getServerBranding } from "@/lib/server-branding";
import { AuthBrandingProvider } from "@/components/providers/AuthBrandingProvider";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const branding = await getServerBranding();
  return <AuthBrandingProvider value={branding}>{children}</AuthBrandingProvider>;
}

import { getServerBranding } from "@/lib/server-branding";
import { AuthBrandingProvider } from "@/components/providers/AuthBrandingProvider";
import { MountToaster } from "@/components/layout/MountToaster";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const branding = await getServerBranding();
  return (
    <>
      <MountToaster />
      <AuthBrandingProvider value={branding}>{children}</AuthBrandingProvider>
    </>
  );
}

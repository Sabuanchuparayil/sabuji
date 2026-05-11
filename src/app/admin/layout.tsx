import { signOut } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { getToken } from "@/lib/bff-token";
import { redirect } from "next/navigation";
import { AdminSidebar } from "@/components/navigation/AdminSidebar";
import { AdminTokenProvider } from "./AdminTokenProvider";
import { AdminShell } from "./AdminShell";
import { DashboardTokenProvider } from "@/app/dashboard/DashboardTokenProvider";
import { getServerBranding } from "@/lib/server-branding";
import { MountToaster } from "@/components/layout/MountToaster";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  // If no session in this request, send to dashboard (avoids false sign-out when RSC
  // segment doesn't include cookie, e.g. client nav from dashboard).
  if (!session?.user) redirect("/dashboard");
  const isPlatformAdmin = (session as { isPlatformAdmin?: boolean })?.isPlatformAdmin === true;
  if (!isPlatformAdmin) redirect("/dashboard");

  const useAuthService = !!process.env.AUTH_SERVICE_URL;
  const token = (await getToken()) ?? "";
  const branding = await getServerBranding();

  return (
    <div className="h-screen flex flex-col bg-gray-50 dark:bg-slate-950 overflow-hidden">
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <MountToaster />
        <AdminSidebar
          brandLabel={branding.name}
          brandLogo={branding.logoUrl}
          signOutHref={useAuthService ? "/api/auth/signout" : undefined}
          signOutAction={useAuthService ? undefined : async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        />
        <main className="flex-1 overflow-auto mt-14 md:mt-0">
          <DashboardTokenProvider token={token}>
          <AdminTokenProvider token={token}>
            <AdminShell>
              {children}
            </AdminShell>
          </AdminTokenProvider>
          </DashboardTokenProvider>
        </main>
      </div>
    </div>
  );
}

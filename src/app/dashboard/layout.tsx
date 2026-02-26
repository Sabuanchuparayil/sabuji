import { signOut } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { getToken } from "@/lib/bff-token";
import { redirect } from "next/navigation";
import { LowCreditBanner } from "@/components/dashboard/LowCreditBanner";
import { DashboardSidebar } from "@/components/navigation/DashboardSidebar";
import { DashboardTokenProvider } from "./DashboardTokenProvider";
import { WhiteLabelProvider } from "@/components/providers/WhiteLabelProvider";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  // If no session in this request, send to login. Dashboard is the main entry; we keep
  // login redirect here. Child layouts (team, onboarding) redirect to /dashboard when null
  // to avoid false sign-out on client nav.
  if (!session?.user) redirect("/auth/login");

  const isPlatformAdmin = (session as { isPlatformAdmin?: boolean })?.isPlatformAdmin === true;
  const agencyRole = (session as { agencyRole?: string })?.agencyRole ?? null;
  const permissions = (session as { permissions?: string[] })?.permissions;
  const useAuthService = !!process.env.AUTH_SERVICE_URL;
  const token = (await getToken()) ?? "";

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <div className="flex flex-1 flex-col overflow-hidden">
        <DashboardTokenProvider token={token}>
        <WhiteLabelProvider>
        <LowCreditBanner />
        <div className="flex flex-1 overflow-hidden">
        <DashboardSidebar
          isPlatformAdmin={isPlatformAdmin}
          agencyRole={agencyRole}
          permissions={permissions}
          signOutHref={useAuthService ? "/api/auth/signout" : undefined}
          signOutAction={useAuthService ? undefined : async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        />
        <main className="flex-1 overflow-auto md:ml-0 mt-14 md:mt-0">{children}</main>
        </div>
        </WhiteLabelProvider>
        </DashboardTokenProvider>
      </div>
    </div>
  );
}

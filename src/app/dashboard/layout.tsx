import { signOut } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { getToken } from "@/lib/bff-token";
import { LowCreditBanner } from "@/components/dashboard/LowCreditBanner";
import { DashboardSidebar } from "@/components/navigation/DashboardSidebar";
import { DashboardTokenProvider } from "./DashboardTokenProvider";
import { FeaturesProvider } from "./FeaturesProvider";
import { WhiteLabelProvider } from "@/components/providers/WhiteLabelProvider";
import { SessionGuard } from "@/components/auth/SessionGuard";
import { getServerBranding } from "@/lib/server-branding";
import { DashboardFloatingWidgets } from "@/components/dashboard/DashboardFloatingWidgets";
import { DashboardShortcuts } from "@/components/dashboard/DashboardShortcuts";
import { DashboardProviders } from "./DashboardProviders";
import { CommandPaletteProvider } from "@/hooks/use-command-palette";
import { AiHealthBanner } from "@/components/dashboard/AiHealthBanner";
import { AppToaster } from "@/components/ui/AppToaster";
import { TopUpDialog } from "@/components/billing/TopUpDialog";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, token, platformBranding] = await Promise.all([
    getSession(),
    getToken(),
    getServerBranding(),
  ]);

  // When server doesn't see the cookie (e.g. Railway proxy on refresh), SessionGuard
  // tries a client fetch before redirecting — avoids false sign-out on refresh
  if (!session?.user) {
    return <SessionGuard serverSession={session}>{null}</SessionGuard>;
  }

  const isPlatformAdmin = (session as { isPlatformAdmin?: boolean })?.isPlatformAdmin === true;
  const agencyRole = (session as { agencyRole?: string })?.agencyRole ?? null;
  const permissions = (session as { permissions?: string[] })?.permissions;
  const useAuthService = !!process.env.AUTH_SERVICE_URL;

  return (
    <div className="dashboard-shell h-dvh max-h-dvh flex flex-col overflow-hidden bg-gray-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <DashboardTokenProvider token={token ?? ""}>
        <DashboardProviders>
        <CommandPaletteProvider>
        <FeaturesProvider treatAllEnabled={isPlatformAdmin}>
        <WhiteLabelProvider platformDefaults={platformBranding}>
        <AppToaster />
        <TopUpDialog />
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <LowCreditBanner />
        <AiHealthBanner />
        <div className="flex min-h-0 flex-1 overflow-hidden">
        <DashboardSidebar
          isPlatformAdmin={isPlatformAdmin}
          agencyRole={agencyRole}
          permissions={permissions}
          userName={session.user.name ?? null}
          userEmail={session.user.email ?? null}
          signOutHref={useAuthService ? "/api/auth/signout" : undefined}
          signOutAction={useAuthService ? undefined : async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        />
        <main className="flex-1 min-h-0 overflow-auto md:ml-0 mt-14 md:mt-0 pb-16 md:pb-0 bg-transparent">{children}</main>
        <DashboardFloatingWidgets />
        <DashboardShortcuts />
        </div>
        </div>
        </WhiteLabelProvider>
        </FeaturesProvider>
        </CommandPaletteProvider>
        </DashboardProviders>
      </DashboardTokenProvider>
    </div>
  );
}

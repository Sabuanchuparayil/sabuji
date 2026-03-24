import { signOut } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { getToken } from "@/lib/bff-token";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { PortalSidebar } from "@/components/navigation/PortalSidebar";
import { DashboardTokenProvider } from "@/app/dashboard/DashboardTokenProvider";
import { getServerBranding } from "@/lib/server-branding";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const headersList = await headers();
  const pathname = headersList.get("x-pathname") || "";

  // Skip auth check for the login page to avoid infinite redirect loop
  if (pathname === "/portal/login") {
    return <>{children}</>;
  }

  const session = await getSession();
  const stakeholderClients = (session as { stakeholderClients?: { clientId: string; role: string }[] })?.stakeholderClients ?? [];

  if (!session?.user?.email) {
    redirect("/portal/login");
  }

  const useAuthService = !!process.env.AUTH_SERVICE_URL;

  const token = (await getToken()) ?? "";
  const branding = await getServerBranding();

  if (!stakeholderClients.length) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center p-8 bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md">
          <h1 className="text-xl font-semibold text-slate-900 mb-2">No client access</h1>
          <p className="text-slate-600 mb-4">You don&apos;t have access to any Brand Portal. Ask your growth partner to send you an invite link, or check your email for a pending invite.</p>
          {useAuthService ? (
            <a href="/api/auth/signout" className="text-indigo-600 hover:underline font-medium">Sign out</a>
          ) : (
            <form action={async () => {
              "use server";
              await signOut({ redirectTo: "/" });
            }}>
              <button type="submit" className="text-indigo-600 hover:underline font-medium">Sign out</button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <DashboardTokenProvider token={token}>
      <div className="min-h-screen flex flex-col bg-slate-50">
        <div className="flex flex-1 overflow-hidden">
          <PortalSidebar
            brandLabel={branding.name}
            brandLogo={branding.logoUrl}
            signOutHref={useAuthService ? "/api/auth/signout" : undefined}
            signOutAction={useAuthService ? undefined : async () => {
              "use server";
              await signOut({ redirectTo: "/" });
            }}
          />
          <main className="flex-1 overflow-auto mt-14 md:mt-0">{children}</main>
        </div>
      </div>
    </DashboardTokenProvider>
  );
}

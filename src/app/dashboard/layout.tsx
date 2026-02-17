import { auth, signOut } from "@/lib/auth";
import { redirect } from "next/navigation";
import { LowCreditBanner } from "@/components/dashboard/LowCreditBanner";
import { DashboardSidebar } from "@/components/navigation/DashboardSidebar";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/auth/login");

  const isPlatformAdmin = (session as { isPlatformAdmin?: boolean })?.isPlatformAdmin === true;
  const agencyRole = (session as { agencyRole?: string })?.agencyRole ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <LowCreditBanner />
      <div className="flex flex-1 overflow-hidden">
        <DashboardSidebar
          isPlatformAdmin={isPlatformAdmin}
          agencyRole={agencyRole}
          signOutAction={async () => {
            "use server";
            await signOut({ callbackUrl: "/" });
          }}
        />
        <main className="flex-1 overflow-auto md:ml-0 mt-14 md:mt-0">{children}</main>
      </div>
    </div>
  );
}

import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

function canManageTeam(agencyRole: string | null, isPlatformAdmin: boolean): boolean {
  if (isPlatformAdmin) return true;
  return agencyRole === "AGENCY_SUPER_ADMIN" || agencyRole === "AGENCY_ADMIN";
}

export default async function TeamLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session?.user) redirect("/auth/login");
  const agencyRole = (session as { agencyRole?: string }).agencyRole ?? null;
  const isPlatformAdmin = (session as { isPlatformAdmin?: boolean }).isPlatformAdmin === true;
  if (!canManageTeam(agencyRole, isPlatformAdmin)) {
    redirect("/dashboard");
  }
  return <>{children}</>;
}

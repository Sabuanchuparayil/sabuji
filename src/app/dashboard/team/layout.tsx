import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

/** AGENCY_VIEWER is blocked (read-only); Editors+ can view the Team page. */
function canViewTeam(agencyRole: string | null, isPlatformAdmin: boolean): boolean {
  if (isPlatformAdmin) return true;
  if (!agencyRole) return false;
  return (
    agencyRole === "AGENCY_SUPER_ADMIN" ||
    agencyRole === "AGENCY_ADMIN" ||
    agencyRole === "AGENCY_EDITOR"
  );
}

export default async function TeamLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  // If no session in this request, send to dashboard (parent layout will redirect to login if truly logged out).
  // This avoids false sign-out when the RSC segment request doesn't include the cookie (e.g. client nav).
  if (!session?.user) redirect("/dashboard");
  const agencyRole = (session as { agencyRole?: string }).agencyRole ?? null;
  const isPlatformAdmin = (session as { isPlatformAdmin?: boolean }).isPlatformAdmin === true;
  if (!canViewTeam(agencyRole, isPlatformAdmin)) {
    redirect("/dashboard");
  }
  return <>{children}</>;
}

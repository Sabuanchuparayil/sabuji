import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";

export default async function PortalStakeholdersLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ clientId: string }>;
}) {
  const { clientId } = await params;
  const session = await getSession();
  const stakeholderClients = (session as { stakeholderClients?: { clientId: string; role: string }[] })?.stakeholderClients ?? [];
  const membership = stakeholderClients.find((s) => s.clientId === clientId);
  if (!membership || membership.role !== "CLIENT_ADMIN") {
    redirect(`/portal/${clientId}`);
  }
  return <>{children}</>;
}

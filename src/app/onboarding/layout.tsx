import { getSession } from "@/lib/session";
import { getToken } from "@/lib/bff-token";
import { redirect } from "next/navigation";
import { DashboardTokenProvider } from "@/app/dashboard/DashboardTokenProvider";

export default async function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session?.user) redirect("/auth/login");
  const token = (await getToken()) ?? "";

  return (
    <DashboardTokenProvider token={token}>
      {children}
    </DashboardTokenProvider>
  );
}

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
  // If no session in this request, send to dashboard (avoids false sign-out when RSC
  // segment doesn't include cookie, e.g. client nav from dashboard → add new brand).
  if (!session?.user) redirect("/dashboard");
  const token = (await getToken()) ?? "";

  return (
    <DashboardTokenProvider token={token}>
      {children}
    </DashboardTokenProvider>
  );
}

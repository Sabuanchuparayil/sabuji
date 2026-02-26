import { signOut } from "@/lib/auth";
import { getSession } from "@/lib/session";
import { getToken } from "@/lib/bff-token";
import { redirect } from "next/navigation";
import { AdminSidebar } from "@/components/navigation/AdminSidebar";
import { AdminTokenProvider } from "./AdminTokenProvider";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session?.user) redirect("/auth/login");
  const isPlatformAdmin = (session as { isPlatformAdmin?: boolean })?.isPlatformAdmin === true;
  if (!isPlatformAdmin) redirect("/dashboard");

  const useAuthService = !!process.env.AUTH_SERVICE_URL;
  const token = (await getToken()) ?? "";

  return (
    <div className="h-screen flex flex-col bg-gray-50 overflow-hidden">
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <AdminSidebar
          signOutHref={useAuthService ? "/api/auth/signout" : undefined}
          signOutAction={useAuthService ? undefined : async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        />
        <main className="flex-1 overflow-auto mt-14 md:mt-0">
          <AdminTokenProvider token={token}>{children}</AdminTokenProvider>
        </main>
      </div>
    </div>
  );
}

import { auth, signOut } from "@/lib/auth";
import { redirect } from "next/navigation";
import { AdminSidebar } from "@/components/navigation/AdminSidebar";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/auth/login");
  const isPlatformAdmin = (session as { isPlatformAdmin?: boolean })?.isPlatformAdmin === true;
  if (!isPlatformAdmin) redirect("/dashboard");

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <div className="flex flex-1 overflow-hidden">
        <AdminSidebar
          signOutAction={async () => {
            "use server";
            await signOut({ callbackUrl: "/" });
          }}
        />
        <main className="flex-1 overflow-auto mt-14 md:mt-0">{children}</main>
      </div>
    </div>
  );
}

import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";

export default async function PortalPage() {
  const session = await getSession();
  const stakeholderClients = (session as { stakeholderClients?: { clientId: string; role: string }[] })?.stakeholderClients ?? [];

  if (!session?.user?.email || !stakeholderClients.length) {
    redirect("/auth/login?callbackUrl=/portal");
  }

  const clientIds = stakeholderClients.map((s) => s.clientId);
  const clients = await prisma.client.findMany({
    where: { id: { in: clientIds } },
    select: { id: true, businessName: true },
  });

  if (clients.length === 1) {
    redirect(`/portal/${clients[0].id}`);
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-900 mb-4">Select a client</h1>
      <ul className="space-y-2">
        {clients.map((c) => (
          <li key={c.id}>
            <Link
              href={`/portal/${c.id}`}
              className="block p-4 bg-white rounded-lg border border-gray-200 hover:border-blue-500 hover:bg-blue-50/50"
            >
              {c.businessName}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

import { getSession } from "@/lib/session";
import { redirect } from "next/navigation";
import Link from "next/link";
import { portalFetch } from "@/lib/portal-api";

type ClientItem = { id: string; businessName: string };

export default async function PortalPage() {
  const session = await getSession();
  if (!session?.user?.email) redirect("/portal/login");

  let clients: ClientItem[] = [];
  try {
    clients = await portalFetch<ClientItem[]>("/clients");
  } catch {
    redirect("/portal/login");
  }
  if (clients.length === 0) redirect("/portal/login");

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

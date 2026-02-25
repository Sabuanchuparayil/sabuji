import { getToken } from "@/lib/bff-token";
import AdminPanel from "./AdminPanel";

export default async function AdminPage() {
  const token = (await getToken()) ?? "";
  return <AdminPanel token={token} />;
}

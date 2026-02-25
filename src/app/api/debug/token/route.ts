import { getToken } from "@/lib/bff-token";
import { cookies } from "next/headers";

export async function GET() {
  const token = await getToken();
  const cookieStore = await cookies();
  
  return Response.json({
    token_exists: !!token,
    token: token ? token.substring(0, 20) + "..." : null,
    all_cookies: Array.from(cookieStore.getAll()).map(c => c.name),
  });
}

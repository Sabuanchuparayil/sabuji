import { NextRequest } from "next/server";
import { proxyToClients } from "@/lib/proxy-to-clients";

/** Explicit proxy: clients-service /clients/:clientId/pulse-history/* */
export async function GET(request: NextRequest, { params }: { params: Promise<{ clientId: string; path?: string[] }> }) {
  const { clientId, path } = await params;
  return proxyToClients(request, "clients", [clientId, "pulse-history", ...(path ?? [])]);
}

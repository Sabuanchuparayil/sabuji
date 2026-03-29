import { NextRequest } from "next/server";
import { proxyToClients } from "@/lib/proxy-to-clients";

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToClients(request, "pulse-leads", path);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToClients(request, "pulse-leads", path);
}

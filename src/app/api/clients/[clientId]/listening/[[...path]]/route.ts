import { NextRequest } from "next/server";
import { proxyToClients } from "@/lib/proxy-to-clients";

/** Explicit proxy: clients-service /clients/:clientId/listening/* */
export async function GET(request: NextRequest, { params }: { params: Promise<{ clientId: string; path?: string[] }> }) {
  const { clientId, path } = await params;
  return proxyToClients(request, "clients", [clientId, "listening", ...(path ?? [])]);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ clientId: string; path?: string[] }> }) {
  const { clientId, path } = await params;
  return proxyToClients(request, "clients", [clientId, "listening", ...(path ?? [])]);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ clientId: string; path?: string[] }> }) {
  const { clientId, path } = await params;
  return proxyToClients(request, "clients", [clientId, "listening", ...(path ?? [])]);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ clientId: string; path?: string[] }> }) {
  const { clientId, path } = await params;
  return proxyToClients(request, "clients", [clientId, "listening", ...(path ?? [])]);
}

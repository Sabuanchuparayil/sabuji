import { NextRequest, NextResponse } from "next/server";
import { proxyToClients } from "@/lib/proxy-to-clients";

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToClients(request, "invites", path);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToClients(request, "invites", path);
}

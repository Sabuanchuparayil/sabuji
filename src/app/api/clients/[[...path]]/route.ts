import { NextRequest } from "next/server";
import { proxyToClients } from "@/lib/proxy-to-clients";

export const config = { api: { bodyParser: { sizeLimit: "6mb" } } };

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToClients(request, "clients", path);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToClients(request, "clients", path);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToClients(request, "clients", path);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToClients(request, "clients", path);
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  return proxyToClients(request, "clients", path);
}

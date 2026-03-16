import { NextRequest } from "next/server";
import { proxyToMarketplace } from "@/lib/proxy-to-marketplace";

export async function GET(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  const prefix = path?.[0] ?? "products";
  const rest = path?.slice(1);
  return proxyToMarketplace(request, prefix, rest);
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  const prefix = path?.[0] ?? "products";
  const rest = path?.slice(1);
  return proxyToMarketplace(request, prefix, rest);
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  const prefix = path?.[0] ?? "products";
  const rest = path?.slice(1);
  return proxyToMarketplace(request, prefix, rest);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path } = await params;
  const prefix = path?.[0] ?? "products";
  const rest = path?.slice(1);
  return proxyToMarketplace(request, prefix, rest);
}

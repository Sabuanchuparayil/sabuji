import { NextRequest } from "next/server";
import { proxyToClients } from "@/lib/proxy-to-clients";

export async function GET(request: NextRequest) {
  return proxyToClients(request, "activity", undefined);
}

import { NextResponse } from "next/server";
import { getServiceBaseUrl, type ServiceName } from "@/lib/env";

const SERVICES: { name: string; key: ServiceName }[] = [
  { name: "Auth", key: "auth" },
  { name: "Platform", key: "platform" },
  { name: "Clients", key: "clients" },
  { name: "Social", key: "social" },
  { name: "Intelligence", key: "intelligence" },
];

export async function GET() {
  const results = await Promise.allSettled(
    SERVICES.map(async (svc) => {
      let url: string;
      try {
        url = getServiceBaseUrl(svc.key);
      } catch {
        return {
          name: svc.name,
          status: "unconfigured" as const,
          statusCode: null,
          responseMs: 0,
          checkedAt: new Date().toISOString(),
        };
      }

      const start = Date.now();
      try {
        const res = await fetch(`${url}/health`, {
          signal: AbortSignal.timeout(5000),
          cache: "no-store",
        });
        return {
          name: svc.name,
          status: res.ok ? ("healthy" as const) : ("degraded" as const),
          statusCode: res.status,
          responseMs: Date.now() - start,
          checkedAt: new Date().toISOString(),
        };
      } catch {
        return {
          name: svc.name,
          status: "down" as const,
          statusCode: null,
          responseMs: Date.now() - start,
          checkedAt: new Date().toISOString(),
        };
      }
    }),
  );

  const services = results.map((r) =>
    r.status === "fulfilled"
      ? r.value
      : {
          name: "Unknown",
          status: "error" as const,
          statusCode: null,
          responseMs: 0,
          checkedAt: new Date().toISOString(),
        },
  );

  const overall = services.every((s) => s.status === "healthy")
    ? "healthy"
    : "degraded";

  return NextResponse.json({ services, overall });
}

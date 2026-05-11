/**
 * OpenTelemetry Tracing Setup
 * 
 * Usage: Import this module at the VERY TOP of your service entry point,
 * BEFORE any other imports.
 * 
 * Example (in apps/auth-service/src/index.ts):
 *   import { initTracing } from "@sabuji/shared";
 *   initTracing("auth-service");
 *   // ... rest of imports ...
 * 
 * Required packages (install in service that uses tracing):
 *   pnpm add @opentelemetry/sdk-node @opentelemetry/auto-instrumentations-node \
 *     @opentelemetry/exporter-trace-otlp-http @opentelemetry/resources \
 *     @opentelemetry/semantic-conventions
 */

let tracingInitialized = false;

export interface TracingConfig {
  serviceName: string;
  otlpEndpoint?: string;
  sampleRate?: number;
  enabled?: boolean;
}

export async function initTracing(serviceNameOrConfig: string | TracingConfig): Promise<void> {
  if (tracingInitialized) return;
  
  const config: TracingConfig = typeof serviceNameOrConfig === "string" 
    ? { serviceName: serviceNameOrConfig }
    : serviceNameOrConfig;

  const enabled = config.enabled ?? (process.env.OTEL_ENABLED === "true" || process.env.OTEL_EXPORTER_OTLP_ENDPOINT !== undefined);
  
  if (!enabled) {
    return;
  }

  try {
    /* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/ban-ts-comment */
    // @ts-ignore - Optional dependency, may not be installed
    const sdkNode = await import("@opentelemetry/sdk-node").catch(() => null) as any;
    // @ts-ignore - Optional dependency, may not be installed
    const autoInstrumentations = await import("@opentelemetry/auto-instrumentations-node").catch(() => null) as any;
    // @ts-ignore - Optional dependency, may not be installed
    const otlpHttp = await import("@opentelemetry/exporter-trace-otlp-http").catch(() => null) as any;
    // @ts-ignore - Optional dependency, may not be installed
    const resources = await import("@opentelemetry/resources").catch(() => null) as any;
    // @ts-ignore - Optional dependency, may not be installed
    const semConv = await import("@opentelemetry/semantic-conventions").catch(() => null) as any;
    /* eslint-enable @typescript-eslint/no-explicit-any, @typescript-eslint/ban-ts-comment */

    if (!sdkNode || !autoInstrumentations || !resources || !semConv) {
      console.warn(`[tracing] OpenTelemetry packages not installed for ${config.serviceName}. Tracing disabled.`);
      return;
    }

    const { NodeSDK } = sdkNode;
    const { getNodeAutoInstrumentations } = autoInstrumentations;
    const { Resource } = resources;
    const { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } = semConv;

    const otlpEndpoint = config.otlpEndpoint || process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
    const traceExporter = otlpEndpoint && otlpHttp 
      ? new otlpHttp.OTLPTraceExporter({ url: `${otlpEndpoint}/v1/traces` }) 
      : undefined;

    const sdk = new NodeSDK({
      resource: new Resource({
        [ATTR_SERVICE_NAME]: config.serviceName,
        [ATTR_SERVICE_VERSION]: process.env.npm_package_version || "1.0.0",
        "deployment.environment": process.env.NODE_ENV || "development",
      }),
      traceExporter,
      instrumentations: [
        getNodeAutoInstrumentations({
          "@opentelemetry/instrumentation-http": {
            ignoreIncomingPaths: ["/health", "/health/ready"],
          },
          "@opentelemetry/instrumentation-fs": { enabled: false },
        }),
      ],
    });

    sdk.start();
    tracingInitialized = true;

    process.on("SIGTERM", () => {
      sdk.shutdown().catch((err: unknown) => console.error("[tracing] Shutdown error:", err));
    });

    console.log(`[tracing] OpenTelemetry initialized for ${config.serviceName}`);
  } catch (err) {
    console.warn(`[tracing] Failed to initialize OpenTelemetry for ${config.serviceName}:`, err);
  }
}

export function isTracingInitialized(): boolean {
  return tracingInitialized;
}

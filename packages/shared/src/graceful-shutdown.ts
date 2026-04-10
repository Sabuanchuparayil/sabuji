import type { Server } from "http";

const SHUTDOWN_TIMEOUT_MS = parseInt(process.env.SHUTDOWN_TIMEOUT_MS ?? "15000", 10);

export function enableGracefulShutdown(
  server: Server,
  opts?: {
    onShutdown?: () => Promise<void>;
    label?: string;
  },
): void {
  const label = opts?.label ?? "service";
  let shuttingDown = false;

  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[${label}] ${signal} received — draining connections (${SHUTDOWN_TIMEOUT_MS}ms timeout)…`);

    const forceExit = setTimeout(() => {
      console.error(`[${label}] Shutdown timed out, forcing exit`);
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceExit.unref();

    server.close(async () => {
      try {
        if (opts?.onShutdown) await opts.onShutdown();
      } catch (e) {
        console.error(`[${label}] Cleanup error:`, e);
      }
      clearTimeout(forceExit);
      console.log(`[${label}] Shutdown complete`);
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

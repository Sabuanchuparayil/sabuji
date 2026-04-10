import { describe, it, expect, vi } from "vitest";
import { enableGracefulShutdown } from "./graceful-shutdown";
import { createServer } from "http";

describe("enableGracefulShutdown", () => {
  it("registers SIGTERM and SIGINT handlers", () => {
    const onSpy = vi.spyOn(process, "on");
    const server = createServer();

    enableGracefulShutdown(server, { label: "test" });

    const events = onSpy.mock.calls.map(([event]) => event);
    expect(events).toContain("SIGTERM");
    expect(events).toContain("SIGINT");

    onSpy.mockRestore();
  });
});

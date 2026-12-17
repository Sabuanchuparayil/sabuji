import { describe, expect, it } from "vitest";
import { createRequire } from "module";
import { brandWorkspacePath } from "./client-workspace-routes";

const require = createRequire(import.meta.url);
const nextConfig = require("../../next.config.js") as {
  redirects: () => Promise<{ source: string; destination: string; permanent: boolean }[]>;
};

describe("legacy brand page redirects", () => {
  it.each(["analytics", "trends", "campaigns"] as const)(
    "permanently redirects /dashboard/:clientId/%s to the canonical workspace path",
    async (subTab) => {
      const rules = await nextConfig.redirects();
      const rule = rules.find((r) => r.source === `/dashboard/:clientId/${subTab}`);
      expect(rule?.permanent).toBe(true);
      expect(rule?.destination.replace(":clientId", "abc")).toBe(
        brandWorkspacePath("abc", "channels", subTab),
      );
    },
  );
});

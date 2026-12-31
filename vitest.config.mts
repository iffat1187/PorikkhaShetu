import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  // GitHub test machines are slower than ours.
  test: { testTimeout: 60_000, hookTimeout: 60_000, env: { DATA_ENCRYPTION_KEY: "0123456789abcdef".repeat(4) }, include: ["src/**/*.test.ts", "tests/**/*.test.ts"] },
});

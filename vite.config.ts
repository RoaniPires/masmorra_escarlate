import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  test: {
    include: ["src/**/*.test.ts", "arquitetura/**/*.test.mjs"],
    testTimeout: 20_000,
  },
});

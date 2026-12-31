import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "./",
  test: {
    include: ["src/**/*.test.ts", "architecture/**/*.test.mjs"],
    testTimeout: 20_000,
  },
});

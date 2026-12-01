import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    exclude: ["test/e2e/**"],
    testTimeout: 15_000,
    // `npm run coverage`: statement coverage of the server and the chart viewer.
    coverage: {
      provider: "v8",
      include: ["src/**", "app/src/**"],
      reporter: ["text-summary", "text"],
    },
  },
});

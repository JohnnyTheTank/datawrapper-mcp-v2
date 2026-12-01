import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    exclude: ["test/e2e/**"],
    testTimeout: 15_000,
    // `npm run coverage` (also in CI): coverage of the server and the chart viewer. The run fails
    // below these thresholds; raise them when coverage grows, never lower them to pass.
    coverage: {
      provider: "v8",
      include: ["src/**", "app/src/**"],
      reporter: ["text-summary", "text"],
      thresholds: { statements: 85, branches: 80, functions: 85, lines: 85 },
    },
  },
});

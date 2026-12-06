import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "server/**/*.test.ts"],
    exclude: ["e2e/**", "node_modules/**", "dist/**"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "json-summary"],
      include: ["src/lib/**/*.ts", "server/**/*.ts"],
      exclude: [
        "**/*.test.ts",
        "server/setup.ts",
        "server/create-superadmin.ts",
        "src/lib/compressImage.ts",
        "src/lib/formValidationSync.ts",
        "src/lib/observability.ts",
      ],
    },
  },
});

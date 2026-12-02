import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts", "src/**/*.test.ts"],
    exclude: ["node_modules", ".next"],
    // Unit tests never open a connection, but some suites transitively import
    // the Prisma client module. Provide a dummy URL so `prisma.ts` can be
    // imported without real secrets (keeps CI self-contained).
    env: {
      DATABASE_URL:
        process.env.DATABASE_URL ||
        "postgresql://postgres:postgres@localhost:5432/ksy_test",
      DIRECT_URL:
        process.env.DIRECT_URL ||
        "postgresql://postgres:postgres@localhost:5432/ksy_test",
      SESSION_SECRET: process.env.SESSION_SECRET || "vitest-test-secret-at-least-32-characters-long",
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      include: ["src/lib/**/*.ts"],
      exclude: ["src/lib/types.ts"],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});

import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "prisma/config";

/**
 * Prisma 7 no longer reads connection strings from schema.prisma.
 * Connection URLs live here; migrations use DIRECT_URL when present and
 * fall back to DATABASE_URL (pooler) otherwise.
 *
 * Prisma's CLI only auto-loads `.env`, but this app uses `.env.local`
 * (Next.js convention), so we load both explicitly for local dev.
 */
function loadLocalEnv(): void {
  for (const file of [".env.local", ".env"]) {
    const path = resolve(process.cwd(), file);
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
      const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match) continue;
      const [, key, rawValue] = match;
      if (process.env[key] !== undefined) continue;
      const value = rawValue.replace(/^(['"])(.*)\1$/, "$2");
      process.env[key] = value;
    }
  }
}

loadLocalEnv();

const migrationUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: migrationUrl ? { url: migrationUrl } : undefined,
});

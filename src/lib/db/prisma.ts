import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

function createPrismaClient() {
  let url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Configure it in .env.local (see .env.example) or in the Vercel project environment variables."
    );
  }

  const isLocal = /localhost|127\.0\.0\.1/.test(url);
  if (!isLocal && !/([?&])sslmode=disable/.test(url)) {
    // The database's certificate chain is not in Node's default CA store
    // ("self-signed certificate in certificate chain"). The previous Prisma
    // engine did not verify server certificates for sslmode=require, so
    // normalise to sslmode=no-verify: TLS encryption stays on, verification
    // is skipped (the pattern Supabase documents for node-postgres).
    if (/([?&])sslmode=[^&]*/.test(url)) {
      url = url.replace(/([?&])sslmode=[^&]*/, "$1sslmode=no-verify");
    } else {
      const separator = url.includes("?") ? "&" : "?";
      url = `${url}${separator}sslmode=no-verify`;
    }
    process.env.DATABASE_URL = url;
  }

  // Prisma 7 connects through a driver adapter (pg) instead of the bundled engine.
  const adapter = new PrismaPg({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_SIZE || 10),
  });

  return new PrismaClient({
    adapter,
    log: process.env.NODE_ENV === "development"
      ? ["error", "warn"]
      : ["error"],
  });
}

export const prisma = globalForPrisma.prisma || createPrismaClient();

globalForPrisma.prisma = prisma;

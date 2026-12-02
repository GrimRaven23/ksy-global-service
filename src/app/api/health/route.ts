import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const checks: Record<string, { status: string; latencyMs?: number; error?: string }> = {};
  const startTime = Date.now();
  // TEMPORARY: ?debug=1 surfaces driver error messages (host/port only, no
  // credentials) to diagnose the production connection failure. Removed after.
  const debug = request.nextUrl.searchParams.has("debug");
  const errMsg = (e: unknown) => (debug ? String(e instanceof Error ? e.message : e).slice(0, 300) : undefined);

  // Database check
  try {
    const dbStart = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    checks.database = { status: "ok", latencyMs: Date.now() - dbStart };
  } catch (e) {
    checks.database = { status: "error", ...(errMsg(e) ? { error: errMsg(e) } : {}) };
  }

  // Company settings check
  try {
    const settingsStart = Date.now();
    const settings = await prisma.companySettings.findUnique({ where: { id: "company_main" }, select: { name: true } });
    checks.companySettings = { status: settings ? "ok" : "missing", latencyMs: Date.now() - settingsStart };
  } catch (e) {
    checks.companySettings = { status: "error", ...(errMsg(e) ? { error: errMsg(e) } : {}) };
  }

  // User count check
  try {
    const userStart = Date.now();
    const userCount = await prisma.user.count({ where: { status: "ACTIVE" } });
    checks.users = { status: "ok", latencyMs: Date.now() - userStart };
    (checks.users as Record<string, unknown>).activeCount = userCount;
  } catch (e) {
    checks.users = { status: "error", ...(errMsg(e) ? { error: errMsg(e) } : {}) };
  }

  // Migration check — schema must include finalized tracking + DEVELOPER role.
  // When missing, document/delivery reads fail while dashboard still works.
  try {
    const migStart = Date.now();
    const cols = await prisma.$queryRaw<{ column_name: string }[]>`
      SELECT column_name FROM information_schema.columns
      WHERE table_name IN ('documents', 'delivery_notes')
        AND column_name IN ('finalized_at', 'finalized_by')
    `;
    const hasCols = cols.length >= 4;
    const roles = await prisma.$queryRaw<{ present: boolean }[]>`
      SELECT ('DEVELOPER' = ANY(enum_range(NULL::"UserRole")::text[])) AS present
    `;
    const hasRole = roles[0]?.present === true;
    const missing: string[] = [];
    if (!hasCols) missing.push("finalized_at/by");
    if (!hasRole) missing.push("UserRole.DEVELOPER");
    checks.migrations = {
      status: missing.length === 0 ? "ok" : "missing",
      latencyMs: Date.now() - migStart,
    };
    (checks.migrations as Record<string, unknown>).missing = missing;
  } catch (e) {
    checks.migrations = { status: "error", ...(errMsg(e) ? { error: errMsg(e) } : {}) };
  }

  const allHealthy = Object.values(checks).every((c) => c.status === "ok");
  const totalLatency = Date.now() - startTime;

  return NextResponse.json(
    {
      status: allHealthy ? "healthy" : "degraded",
      checks,
      latencyMs: totalLatency,
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || "unknown",
    },
    { status: allHealthy ? 200 : 503 }
  );
}

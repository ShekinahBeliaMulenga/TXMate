import { NextResponse } from "next/server";

/**
 * A liveness check that never touches the database. An uptime monitor can call it every few minutes to keep the web
 * server awake without waking the database, which has its own free-hours allowance. Use /api/health/db to test the database.
 */
export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}

export function HEAD() {
  return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
}

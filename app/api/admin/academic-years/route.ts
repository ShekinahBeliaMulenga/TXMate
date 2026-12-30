import { NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin/guard";
import { createAcademicYear, setCurrentAcademicYear, updateAcademicYear } from "@/lib/admin/academic-years";

const NO_STORE = { "Cache-Control": "no-store" };
const bad = (error: string) => NextResponse.json({ error }, { status: 400, headers: NO_STORE });
const text = (value: unknown, max: number) => (typeof value === "string" && value.length > 0 && value.length <= max ? value : null);

/**
 * POST  /api/admin/academic-years  { universityId, startDate, endDate, makeCurrent, name? }   adds a year; without a name it is named from the dates
 * PATCH /api/admin/academic-years  { yearId, name, startDate, endDate }                      edits a year
 * PATCH /api/admin/academic-years  { yearId, setCurrent: true }                              makes a year the current one
 * Dates are "YYYY-MM-DD". University admins can only change their own universities' years.
 */
async function handle(request: Request, method: "POST" | "PATCH") {
  try {
    const result = await authorizeAdmin("academic-years:manage");
    if (!result.ok) return result.response;
    const body: unknown = await request.json().catch(() => null);
    if (typeof body !== "object" || body === null || Array.isArray(body)) return bad("Request body must be a JSON object.");
    const input = body as Record<string, unknown>;

    let outcome;
    if (method === "POST") {
      const universityId = text(input.universityId, 100);
      if (!universityId || (input.name !== undefined && typeof input.name !== "string") || typeof input.startDate !== "string" || typeof input.endDate !== "string" || typeof input.makeCurrent !== "boolean") return bad("Some details are missing or invalid.");
      outcome = await createAcademicYear(result.admin, { universityId, name: input.name as string | undefined, startDate: input.startDate, endDate: input.endDate, makeCurrent: input.makeCurrent, context: result.context });
    } else {
      const yearId = text(input.yearId, 100);
      if (!yearId) return bad("Some details are missing or invalid.");
      if (input.setCurrent === true) {
        outcome = await setCurrentAcademicYear(result.admin, { yearId, context: result.context });
      } else {
        if (typeof input.name !== "string" || typeof input.startDate !== "string" || typeof input.endDate !== "string") return bad("Some details are missing or invalid.");
        outcome = await updateAcademicYear(result.admin, { yearId, name: input.name, startDate: input.startDate, endDate: input.endDate, context: result.context });
      }
    }
    if (!outcome.ok) return NextResponse.json({ error: outcome.error }, { status: outcome.status, headers: NO_STORE });
    return NextResponse.json({ message: outcome.message }, { headers: NO_STORE });
  } catch (error) {
    console.error("/api/admin/academic-years failed:", error);
    return NextResponse.json({ error: "An unexpected error occurred." }, { status: 500, headers: NO_STORE });
  }
}

export const POST = (request: Request) => handle(request, "POST");
export const PATCH = (request: Request) => handle(request, "PATCH");

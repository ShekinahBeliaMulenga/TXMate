import { NextResponse } from "next/server";
import { authorizeAdmin } from "@/lib/admin/guard";
import { NO_STORE, serverError } from "@/lib/admin/api-helpers";
import { listReviews, listReviewsByStudent } from "@/lib/admin/moderation";

/** GET /api/admin/reviews?q=&state=all|visible|hidden&from=YYYY-MM-DD&to=YYYY-MM-DD&page=&view=list|students */
export async function GET(request: Request) {
  try {
    const result = await authorizeAdmin("reviews:moderate");
    if (!result.ok) return result.response;
    const params = new URL(request.url).searchParams;
    const input = { q: params.get("q") ?? "", state: (params.get("state") ?? "all").slice(0, 10), from: (params.get("from") ?? "").slice(0, 10), to: (params.get("to") ?? "").slice(0, 10), page: Number.parseInt(params.get("page") ?? "1", 10) || 1 };
    const data = params.get("view") === "students" ? await listReviewsByStudent(result.admin, input) : await listReviews(result.admin, input);
    return NextResponse.json(data, { headers: NO_STORE });
  } catch (error) {
    return serverError("GET /api/admin/reviews", error);
  }
}

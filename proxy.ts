import { NextResponse, type NextRequest } from "next/server";
import { buildEnforcedCsp, buildReportOnlyCsp, makeNonce } from "@/lib/security-headers";

/**
 * Adds the Content-Security-Policy to page responses. Each response gets its own nonce, which Next.js reads from the
 * request header below and puts on its own scripts. The full policy is report-only for now; see lib/security-headers.ts.
 */
export function proxy(request: NextRequest) {
  const nonce = makeNonce();
  const reportOnly = buildReportOnlyCsp({
    nonce,
    dev: process.env.NODE_ENV !== "production",
    r2Endpoint: process.env.R2_ENDPOINT,
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  // Next.js looks for the nonce in the request's Content-Security-Policy header (not the report-only one) and puts it on
  // its own inline scripts. This copy only feeds that step: browsers never see request headers, and the response below
  // is what enforces or reports.
  requestHeaders.set("content-security-policy", reportOnly);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  // The attendance report page previews the PDF it has just fetched, which needs a blob: document to be allowed.
  response.headers.set("Content-Security-Policy", buildEnforcedCsp({ allowBlobDocuments: request.nextUrl.pathname === "/student/reports" }));
  response.headers.set("Content-Security-Policy-Report-Only", reportOnly);
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: not API routes, Next's own files, or static files with an extension.
      source: "/((?!api|_next/static|_next/image|.*\\..*).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};

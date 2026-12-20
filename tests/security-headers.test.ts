import { describe, expect, it } from "bun:test";
import { buildEnforcedCsp, buildReportOnlyCsp, httpsOriginOf, makeNonce, staticSecurityHeaders } from "@/lib/security-headers";

const directive = (csp: string, name: string) => csp.split("; ").find((part) => part.startsWith(`${name} `)) ?? "";

describe("security headers", () => {
  it("includes the headers that were missing before", () => {
    const names = staticSecurityHeaders.map((h) => h.key);
    for (const key of ["Strict-Transport-Security", "Permissions-Policy", "Cross-Origin-Opener-Policy", "X-Content-Type-Options", "X-Frame-Options"]) {
      expect(names).toContain(key);
    }
    const hsts = staticSecurityHeaders.find((h) => h.key === "Strict-Transport-Security")!.value;
    expect(hsts).not.toContain("includeSubDomains");
  });

  it("makes a different nonce each time", () => {
    expect(makeNonce()).not.toBe(makeNonce());
    expect(makeNonce()).toMatch(/^[A-Za-z0-9+/=]+$/);
  });

  it("enforces only directives that cannot break a page", () => {
    const csp = buildEnforcedCsp();
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("script-src");
  });

  it("only lets scripts run from this site or with the nonce, and never allows unsafe-inline scripts", () => {
    const csp = buildReportOnlyCsp({ nonce: "abc" });
    const script = directive(csp, "script-src");
    expect(script).toBe("script-src 'self' 'nonce-abc'");
    expect(script).not.toContain("unsafe");
    expect(csp).toContain("report-uri /api/csp-report");
  });

  it("allows eval only in development", () => {
    expect(directive(buildReportOnlyCsp({ nonce: "n", dev: true }), "script-src")).toContain("'unsafe-eval'");
    expect(directive(buildReportOnlyCsp({ nonce: "n", dev: false }), "script-src")).not.toContain("unsafe-eval");
  });

  it("adds the storage host for previews and ignores a bad endpoint", () => {
    const ok = buildReportOnlyCsp({ nonce: "n", r2Endpoint: "https://acct.r2.cloudflarestorage.com" });
    expect(directive(ok, "frame-src")).toContain("https://*.r2.cloudflarestorage.com");
    const bad = buildReportOnlyCsp({ nonce: "n", r2Endpoint: "javascript:alert(1)" });
    expect(bad).not.toContain("javascript");
    expect(httpsOriginOf("http://insecure.example")).toBeNull();
    expect(httpsOriginOf("https://x.example/path?q=1")).toBe("https://x.example");
  });

  it("keeps plugins off except for blob documents on the report page", () => {
    expect(buildEnforcedCsp()).toContain("object-src 'none'");
    const allowed = buildEnforcedCsp({ allowBlobDocuments: true });
    expect(allowed).toContain("object-src blob:");
    expect(allowed).not.toContain("object-src 'none'");
    expect(allowed).toContain("frame-ancestors 'self'");
  });
});

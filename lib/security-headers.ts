/**
 * Security headers, built in one place so they can be tested without starting the app.
 *
 * Two groups:
 * - `staticSecurityHeaders` never change per request and are set from next.config.ts.
 * - The Content-Security-Policy needs a fresh nonce on every page request, so `proxy.ts` builds it with the
 *   functions below. It is sent in two parts:
 *     1. `buildEnforcedCsp`: directives that cannot break a page (no framing by other sites, no plugins, no <base> tricks). Enforced now.
 *     2. `buildReportOnlyCsp`: the full policy. Browsers only report what it would block (to /api/csp-report) and
 *        block nothing, so it can be watched for a while and then promoted to enforced.
 */

export const CSP_REPORT_PATH = "/api/csp-report";

export const staticSecurityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Browsers ignore this over plain http, so local development is unaffected. No includeSubDomains or preload:
  // those are hard to undo and should be chosen on purpose once every subdomain serves https.
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  // The app uses none of these. Turning them off means injected code cannot ask for them either.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), interest-cohort=()" },
  // Keeps other windows from reaching this one, while still allowing sign-in popups to talk back.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
];

export type CspOptions = {
  nonce: string;
  /** Next.js development builds need eval() for hot reload. Never true in production. */
  dev?: boolean;
  /** R2_ENDPOINT, if set. Document previews and stored images are served from its host. */
  r2Endpoint?: string;
};

/** A random value for one response. Base64 of 16 random bytes, safe to put inside a header. */
export function makeNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** The origin of a URL, or null if it is missing or not an https URL (so a bad setting can never widen the policy). */
export function httpsOriginOf(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

function storageOrigins(r2Endpoint: string | undefined): string[] {
  const own = httpsOriginOf(r2Endpoint);
  return [...new Set(["https://*.r2.cloudflarestorage.com", ...(own ? [own] : [])])];
}

/** Directives that are safe to enforce on every page today. */
export function buildEnforcedCsp({ allowBlobDocuments = false }: { allowBlobDocuments?: boolean } = {}): string {
  // Chrome shows a PDF inside a page through its built-in viewer, which counts as a plugin. Plugins stay off everywhere
  // except the one page that previews a PDF it has just downloaded, and even there only for a blob: document the page made itself.
  const objectSrc = allowBlobDocuments ? "object-src blob:" : "object-src 'none'";
  return ["frame-ancestors 'self'", "base-uri 'self'", objectSrc].join("; ");
}

/** The full policy, meant for Content-Security-Policy-Report-Only until the reports are clean. */
export function buildReportOnlyCsp({ nonce, dev = false, r2Endpoint }: CspOptions): string {
  const storage = storageOrigins(r2Endpoint);
  const firebase = [
    "https://fcmregistrations.googleapis.com",
    "https://firebaseinstallations.googleapis.com",
    "https://fcm.googleapis.com",
    "https://firebase.googleapis.com",
  ];
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // Scripts only run if they come from this site or carry this response's nonce. Inline scripts an attacker injects have no nonce.
    "script-src": ["'self'", `'nonce-${nonce}'`, ...(dev ? ["'unsafe-eval'"] : [])],
    // React and Tailwind set inline style attributes, which nonces cannot cover. Styles cannot run code, so this is the accepted trade.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    // ws/wss is the Socket.IO connection back to this site.
    "connect-src": ["'self'", "ws:", "wss:", ...firebase, ...storage],
    "frame-src": ["'self'", "blob:", ...storage],
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    "media-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'self'"],
  };
  const body = Object.entries(directives).map(([name, values]) => `${name} ${values.join(" ")}`);
  return [...body, `report-uri ${CSP_REPORT_PATH}`].join("; ");
}

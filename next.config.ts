import type { NextConfig } from "next";
import path from "node:path";
import { staticSecurityHeaders } from "./lib/security-headers";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.*.*"],
  turbopack: {
    root: path.resolve("."),
  },
  // The type check needs more memory than Render's free instance (512 MB) has, so the build there skips it
  // (SKIP_TYPECHECK=1 in render.yaml). Type errors are still caught by `npm run typecheck` and by CI on every push.
  typescript: { ignoreBuildErrors: process.env.SKIP_TYPECHECK === "1" },
  async headers() {
    return [{ source: "/:path*", headers: staticSecurityHeaders }];
  },
};

export default nextConfig;

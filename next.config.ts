import type { NextConfig } from "next";
import path from "node:path";
import { staticSecurityHeaders } from "./lib/security-headers";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.*.*"],
  turbopack: {
    root: path.resolve("."),
  },
  async headers() {
    return [{ source: "/:path*", headers: staticSecurityHeaders }];
  },
};

export default nextConfig;

"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

function isInstalledApp() {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return window.matchMedia("(display-mode: standalone)").matches || iosStandalone;
}

/**
 * The public home page is for the browser. Inside the installed app it should never be the first thing someone sees:
 * a signed-in person goes where their account belongs (the same answer the login page uses), and anyone else goes to the
 * login page. The cover hides the page, in the installed app only, until that has happened.
 */
export default function InstalledAppRedirect() {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isInstalledApp()) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/auth/redirect", { cache: "no-store" });
        if (cancelled) return;
        if (response.status === 401) {
          window.location.replace("/login");
          return;
        }
        const data = (await response.json().catch(() => ({}))) as { redirectTo?: string };
        if (response.ok && typeof data.redirectTo === "string" && data.redirectTo.startsWith("/")) {
          window.location.replace(data.redirectTo);
          return;
        }
        setFailed(true);
      } catch {
        // Offline or the server is unreachable: leave the home page visible instead of a blank screen.
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) return null;
  return (
    <div className="tx-installed-cover" aria-hidden="true">
      <Image src="/icons/logo-mark.png" alt="" width={360} height={312} priority className="h-auto w-20" />
    </div>
  );
}

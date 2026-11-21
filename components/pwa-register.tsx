"use client";

import { useEffect } from "react";

const WORKER_URL = "/firebase-messaging-sw.js";

/**
 * Registers TXMate's service worker for everyone, not only people who turn on notifications. Browsers treat a
 * site with a manifest and a working service worker as installable, and the same worker shows the offline page.
 * It is the worker push notifications already use, so asking for notification permission later reuses it.
 */
export default function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    let cancelled = false;
    void (async () => {
      try {
        const existing = await navigator.serviceWorker.getRegistration("/");
        const current = existing?.active ?? existing?.waiting ?? existing?.installing;
        const wanted = new URL(WORKER_URL, window.location.origin).href;
        if (cancelled || (existing && current?.scriptURL === wanted)) return;
        await navigator.serviceWorker.register(WORKER_URL, { updateViaCache: "none" });
      } catch (error) {
        console.warn("[pwa] The service worker could not be registered:", error instanceof Error ? error.message : error);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return null;
}

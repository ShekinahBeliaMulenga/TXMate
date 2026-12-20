"use client";

import { readJson } from "@/lib/client/read-json";
import { useEffect, useState, useSyncExternalStore } from "react";
import { NOTIFICATIONS_CHANGED_EVENT } from "./notification-format";

const MOBILE_NAV_QUERY = "(max-width: 1023px)"; // below Tailwind's lg: the layout that uses the bottom tab bar
const MIN_GAP_MS = 5_000; // focus and visibility changes often arrive together; one request is enough
const MAX_BACKOFF_STEPS = 4; // 30 s, 60 s, 2 min, 4 min, then 8 min at most

function subscribeToMobileNav(onChange: () => void) {
  const query = window.matchMedia(MOBILE_NAV_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** True while the phone layout (bottom tab bar) is showing. False on the server and on desktop. */
export function useIsMobileNav(): boolean {
  return useSyncExternalStore(subscribeToMobileNav, () => window.matchMedia(MOBILE_NAV_QUERY).matches, () => false);
}

/**
 * The number on the phone's Notifications tab: unread notifications that arrived since the person last opened the
 * notifications page (the server works this out, so it is the same on every device).
 *
 * It only runs while `enabled` (on desktop the notification bell keeps its own count), and it is gentle on the server:
 * - one request at a time, and no more than one every few seconds when focus and visibility changes arrive together;
 * - nothing is requested while the tab is hidden, and it catches up as soon as the tab is visible again;
 * - after a failed request it waits longer each time (up to about 8 minutes) and returns to normal after a success;
 * - it stops for good if the session has ended (401/403);
 * - the schedule is jittered slightly so many open tabs do not hit the server on the same second.
 * Reading, deleting or receiving a notification refreshes it straight away through NOTIFICATIONS_CHANGED_EVENT.
 */
export function useUnreadNotificationCount(enabled: boolean, intervalMs = 30_000): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let inFlight = false;
    let lastStartedAt = 0;
    let failures = 0;
    let stopped = false;
    let refreshQueued = false; // a forced refresh that arrived while another request was running

    const visible = () => document.visibilityState === "visible";

    function schedule() {
      window.clearTimeout(timer);
      if (stopped || !visible()) return; // a hidden tab waits for visibilitychange
      const base = Math.min(intervalMs * 2 ** failures, intervalMs * 2 ** MAX_BACKOFF_STEPS);
      timer = window.setTimeout(() => void refresh(false), base * (0.9 + Math.random() * 0.2));
    }

    async function refresh(force: boolean) {
      if (stopped || !visible()) return;
      if (inFlight) { if (force) refreshQueued = true; return; } // run it right after, or the badge would keep the old number
      if (!force && Date.now() - lastStartedAt < MIN_GAP_MS) { schedule(); return; }
      inFlight = true;
      lastStartedAt = Date.now();
      try {
        const response = await fetch("/api/student/notifications?countOnly=1", { cache: "no-store", signal: controller.signal });
        if (response.status === 401 || response.status === 403) { stopped = true; return; }
        if (!response.ok) throw new Error(`Unexpected status ${response.status}`);
        const body = (await readJson(response)) as { unreadCount?: number; badgeCount?: number };
        const shown = typeof body.badgeCount === "number" ? body.badgeCount : body.unreadCount;
        if (typeof shown === "number") setCount(shown);
        failures = 0;
      } catch {
        if (controller.signal.aborted) return;
        failures = Math.min(failures + 1, MAX_BACKOFF_STEPS);
      } finally {
        inFlight = false;
        if (refreshQueued && !stopped) { refreshQueued = false; void refresh(true); } else schedule();
      }
    }

    const wake = () => void refresh(false);
    const changed = () => void refresh(true);

    void refresh(true);
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, changed);

    return () => {
      stopped = true;
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, changed);
    };
  }, [enabled, intervalMs]);

  return enabled ? count : 0;
}

"use client";

import { useEffect, useRef } from "react";

/**
 * Makes the browser's (or phone's) Back button close a full-screen overlay instead of leaving the page.
 *
 * While the overlay is mounted it owns one extra history entry (same address, so nothing visible changes).
 * Back removes that entry and closes the overlay; closing the overlay any other way (a close button, Escape,
 * a decision) removes the entry again so history stays clean. Works with the Next.js router, which keeps
 * its own state in the entries that `pushState` creates.
 */
// A removal that is waiting for the next tick. If the overlay mounts again straight away (React's development double
// run, or one overlay replacing another) it reuses the entry instead of removing and re-adding it.
let pendingRemoval: number | null = null;

export function useBackClosesOverlay(onClose: () => void): void {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (pendingRemoval !== null) {
      window.clearTimeout(pendingRemoval);
      pendingRemoval = null;
    } else {
      window.history.pushState({ ...window.history.state, txOverlay: true }, "");
    }
    let navigatedBack = false;

    const onPopState = () => {
      // Still on an overlay entry (for example a stale one): not the Back press that leaves ours.
      if (window.history.state?.txOverlay) return;
      navigatedBack = true;
      closeRef.current();
    };
    window.addEventListener("popstate", onPopState);

    return () => {
      window.removeEventListener("popstate", onPopState);
      // Closed some other way: take back the entry we added, unless navigation has already moved on.
      if (navigatedBack) return;
      pendingRemoval = window.setTimeout(() => {
        pendingRemoval = null;
        if (window.history.state?.txOverlay) window.history.back();
      }, 0);
    };
  }, []);
}

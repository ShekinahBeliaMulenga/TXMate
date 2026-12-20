"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { MODE_COOKIE, parseMode, type AppMode } from "@/lib/app-mode";

const EVENT = "txmate:mode-changed";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/** The mode the server read from the cookie. It is what the first paint shows, so nothing flashes to the wrong side. */
const InitialModeContext = createContext<AppMode>("STUDENT");

export function ModeProvider({ initialMode, children }: { initialMode: AppMode; children: ReactNode }) {
  return <InitialModeContext.Provider value={initialMode}>{children}</InitialModeContext.Provider>;
}

function read(): AppMode {
  const match = document.cookie.split("; ").find((part) => part.startsWith(`${MODE_COOKIE}=`));
  return parseMode(match ? decodeURIComponent(match.slice(MODE_COOKIE.length + 1)) : null);
}

/** Saves the mode in a cookie and tells every component that shows it. */
export function writeMode(mode: AppMode) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${MODE_COOKIE}=${mode}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secure}`;
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

/** The saved mode. */
export function useStoredMode(): AppMode {
  const initial = useContext(InitialModeContext);
  return useSyncExternalStore(subscribe, read, () => initial);
}

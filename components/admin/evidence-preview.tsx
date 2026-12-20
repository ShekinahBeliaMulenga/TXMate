"use client";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useBackClosesOverlay } from "@/lib/client/use-back-closes-overlay";

type Source = { status: "loading" } | { status: "ready"; url: string } | { status: "error"; message: string };

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70";

/** Fetches a short-lived link and shows the document. Remounted (via `key`) to try again, which also records a fresh view in the audit log. */
function Viewer({ endpoint, isPdf, title, onFailed }: { endpoint: string; isPdf: boolean; title: string; onFailed: (message: string) => void }) {
  const [source, setSource] = useState<Source>({ status: "loading" });
  const [loaded, setLoaded] = useState(false);
  const [fullSize, setFullSize] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(endpoint, { cache: "no-store" });
        const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
        if (cancelled) return;
        if (!response.ok || !body.url) throw new Error(body.error || "Unable to open this document.");
        setSource({ status: "ready", url: body.url });
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error && err.message !== "Failed to fetch" ? err.message : "Unable to reach the server. Check your connection and try again.";
        setSource({ status: "error", message });
        onFailed(message);
      }
    })();
    return () => { cancelled = true; };
  }, [endpoint, onFailed]);

  if (source.status === "error") return <p role="alert" className="m-auto max-w-sm px-6 text-center text-sm text-white/85">{source.message}</p>;
  return (
    <>
      {!loaded && <div role="status" className="absolute inset-0 flex items-center justify-center text-sm text-white/70"><span className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" /><span className="ml-2.5">Loading document…</span></div>}
      {source.status === "ready" && (isPdf ? (
        <iframe title={title} src={source.url} onLoad={() => setLoaded(true)} className="h-full w-full bg-white" />
      ) : (
        <div className={`h-full w-full overflow-auto ${fullSize ? "" : "flex items-center justify-center"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a private, short-lived signed URL; next/image would proxy it */}
          <img src={source.url} alt={title} onLoad={() => setLoaded(true)} onError={() => { const message = "The image could not be shown. The link may have expired."; setSource({ status: "error", message }); onFailed(message); }} onClick={() => setFullSize((v) => !v)} className={`${fullSize ? "max-w-none cursor-zoom-out" : "max-h-full max-w-full cursor-zoom-in object-contain"} ${loaded ? "" : "invisible"}`} />
        </div>
      ))}
      {source.status === "ready" && loaded && !isPdf && <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-[11px] text-white/80">Click the image to {fullSize ? "fit it to the window" : "see it full size"}</p>}
    </>
  );
}

/**
 * A large pop-up for reading an identity document without leaving the page. Rendered in a portal so no
 * ancestor can clip it. Escape or the backdrop closes it; the decision buttons sit beside the document.
 */
export default function EvidencePreview({ title, meta, endpoint, isPdf, onClose, children, notice = "Opening a document is recorded in the audit log." }: { title: string; meta: string; endpoint: string; isPdf: boolean; onClose: () => void; children?: React.ReactNode; notice?: string }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const markFailed = useCallback(() => setFailed(true), []); // stable: Viewer's effect depends on it
  useBackClosesOverlay(onClose); // Back closes the preview and stays on the page

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = previous; };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-stretch justify-center bg-black/70 p-0 backdrop-blur-sm sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex w-full max-w-5xl flex-col overflow-hidden bg-[#1c1917] shadow-2xl sm:rounded-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-white">{title}</h2>
            <p className="truncate text-xs text-white/60">{meta}</p>
          </div>
          <button type="button" autoFocus onClick={onClose} aria-label="Close preview" className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 ${FOCUS}`}>
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div className="relative flex min-h-0 flex-1 bg-black/40">
          <Viewer key={attempt} endpoint={endpoint} isPdf={isPdf} title={title} onFailed={markFailed} />
        </div>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3">
          <p className="text-xs text-white/55">{notice}</p>
          <div className="flex flex-wrap items-center gap-2">
            {failed && <button type="button" onClick={() => { setFailed(false); setAttempt((n) => n + 1); }} className={`inline-flex h-9 items-center rounded-lg bg-white/10 px-3 text-[13px] font-semibold text-white hover:bg-white/20 ${FOCUS}`}>Try again</button>}
            {children}
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

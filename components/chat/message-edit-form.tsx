"use client";

import type { KeyboardEvent } from "react";

/** The inline editor shown inside a message bubble. `tone` is the bubble it sits in: "dark" (maroon) or "light" (white or cream). */
export default function MessageEditForm({ draft, onDraft, error, busy, maxLength, tone, onSave, onCancel, onKeyDown }: {
  draft: string;
  onDraft: (value: string) => void;
  error: string;
  busy: boolean;
  maxLength: number;
  tone: "dark" | "light";
  onSave: () => void;
  onCancel: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
}) {
  const dark = tone === "dark";
  return (
    <div className="w-full min-w-[min(60vw,13rem)]">
      <textarea
        autoFocus
        value={draft}
        onChange={(event) => onDraft(event.target.value)}
        onKeyDown={onKeyDown}
        maxLength={maxLength}
        rows={Math.min(5, Math.max(1, draft.split("\n").length))}
        aria-label="Edit your message"
        className={`block w-full resize-none rounded-md border px-1.5 py-1 text-[13px] leading-snug outline-none ${dark ? "border-white/30 bg-white/10 text-white placeholder:text-white/50 focus:border-white/70" : "border-[#d9cdc5] bg-white text-[#282321] focus:border-[#7d1f2a]"}`}
      />
      {error && <p role="alert" className={`mt-1 text-[11px] font-medium ${dark ? "text-amber-200" : "text-red-700"}`}>{error}</p>}
      <div className="mt-1 flex justify-end gap-1">
        <button type="button" onClick={onCancel} disabled={busy} className={`rounded px-2 py-0.5 text-[10.5px] font-semibold ${dark ? "text-white/80 hover:bg-white/10" : "text-[#6f655f] hover:bg-black/5"}`}>Cancel</button>
        <button type="button" onClick={onSave} disabled={busy || !draft.trim()} className={`rounded px-2 py-0.5 text-[10.5px] font-semibold disabled:opacity-60 ${dark ? "bg-white text-[#7d1f2a]" : "bg-[#7d1f2a] text-white"}`}>{busy ? "Saving…" : "Save"}</button>
      </div>
    </div>
  );
}

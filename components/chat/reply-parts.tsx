"use client";

import { Icon } from "@/components/ui/icon";

/** The reply button shown beside a message on screens with a mouse. Touch screens swipe instead. */
export function ReplyButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Reply to this message" title="Reply" className="mb-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-400 opacity-0 transition hover:bg-stone-200/70 hover:text-[#7d1f2a] focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#7d1f2a] group-hover/row:opacity-100 [@media(pointer:coarse)]:hidden">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5"><path d="m9 17-5-5 5-5" /><path d="M20 18v-2a4 4 0 0 0-4-4H4" /></svg>
    </button>
  );
}

const QUOTE_TONES = {
  own: "border-white/70 bg-white/15 text-white/90",
  other: "border-[#7d1f2a] bg-[#f4eceb] text-stone-700",
  announcement: "border-[#8f4e00] bg-[#f6e6bf] text-[#3b2a07]",
} as const;

/** The quoted message shown inside a reply's bubble. Selecting it scrolls to the original when that is on screen. */
export function ReplyQuote({ name, text, tone, onJump }: { name: string; text: string; tone: keyof typeof QUOTE_TONES; onJump: () => void }) {
  return (
    <button type="button" onClick={onJump} className={`mb-1 block w-full rounded-lg border-l-4 px-2 py-1 text-left text-xs ${QUOTE_TONES[tone]}`}>
      <span className="block truncate font-semibold">{name}</span>
      <span className="line-clamp-2 break-words opacity-90">{text}</span>
    </button>
  );
}

/** Shown above the composer while a reply is being written. */
export function ReplyBar({ name, text, onCancel }: { name: string; text: string; onCancel: () => void }) {
  return (
    <div className="mb-2 flex items-start gap-2 rounded-xl border-l-4 border-[#7d1f2a] bg-[#f4eceb] py-1.5 pl-3 pr-1.5">
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-[#7d1f2a]">Replying to {name}</p>
        <p className="line-clamp-1 break-words text-xs text-stone-600">{text}</p>
      </div>
      <button type="button" onClick={onCancel} aria-label="Cancel reply" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-stone-500 hover:bg-white/70 focus-visible:outline-2 focus-visible:outline-[#7d1f2a]"><Icon name="close" className="h-3.5 w-3.5" /></button>
    </div>
  );
}

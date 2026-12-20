"use client";

import Sheet from "@/components/student/sheet";

type Props = {
  title: string;
  message: string;
  confirmLabel: string;
  /** Text of the button that closes the pop-up without doing anything. Defaults to "Cancel". */
  dismissLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
  /** "danger" (red, for removing things) or "neutral" (brand colour, for things like signing out). */
  tone?: "danger" | "neutral";
  /** While the action runs: both buttons are disabled and the confirm button shows `busyLabel`. */
  busy?: boolean;
  busyLabel?: string;
  /** Why the action failed, shown above the buttons. */
  error?: string | null;
};

/** Asks before something that can't be undone with one click. Cancel is the safe default. */
export default function ConfirmSheet({ title, message, confirmLabel, dismissLabel = "Cancel", onConfirm, onClose, tone = "danger", busy = false, busyLabel, error }: Props) {
  const danger = tone === "danger";
  return (
    <Sheet
      label={title}
      onClose={onClose}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="rounded-lg border border-[#d8cec5] bg-white px-4 py-2.5 text-sm font-semibold text-[#4e4742] transition hover:bg-[#faf8f6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 disabled:opacity-50">{dismissLabel}</button>
          <button type="button" onClick={onConfirm} disabled={busy} className={`rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition focus:outline-none focus-visible:ring-2 disabled:cursor-wait disabled:opacity-60 ${danger ? "bg-[#b3261e] hover:bg-[#8f1e18] focus-visible:ring-[#b3261e]/40" : "bg-[#7d1f2a] hover:bg-[#681923] focus-visible:ring-[#7d1f2a]/40"}`}>{busy ? busyLabel ?? confirmLabel : confirmLabel}</button>
        </div>
      }
    >
      <div className="px-5 pb-6 pt-6 text-center sm:px-8">
        <span aria-hidden="true" className={`tx-pop mx-auto flex h-12 w-12 items-center justify-center rounded-full ${danger ? "bg-red-50 text-[#b3261e]" : "bg-[#f4eceb] text-[#7d1f2a]"}`}>
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
            {danger
              ? <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
              : <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />}
          </svg>
        </span>
        <h2 className="mt-4 text-lg font-semibold tracking-tight text-[#241f1c]">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-[#625954]">{message}</p>
        {error && <p role="alert" className="mt-3 text-sm leading-5 text-red-700">{error}</p>}
      </div>
    </Sheet>
  );
}

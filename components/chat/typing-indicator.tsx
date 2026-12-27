/** Bouncing dots with a short label, shown above the message box while someone else is typing. */
export function TypingIndicator({ names }: { names: string[] }) {
  if (names.length === 0) return null;
  const label =
    names.length === 1 ? `${names[0]} is typing` : names.length === 2 ? `${names[0]} and ${names[1]} are typing` : "Several people are typing";
  return (
    <div role="status" aria-live="polite" className="flex shrink-0 items-center gap-2 bg-[#faf8f7] px-4 py-1.5 text-xs text-stone-500 sm:px-6">
      <span aria-hidden="true" className="inline-flex items-center gap-1 rounded-2xl rounded-bl-md bg-white px-2.5 py-2 shadow-sm ring-1 ring-[#eee5de]">
        <span className="tx-sheks-dot" />
        <span className="tx-sheks-dot" style={{ animationDelay: "0.15s" }} />
        <span className="tx-sheks-dot" style={{ animationDelay: "0.3s" }} />
      </span>
      <span className="truncate">{label}</span>
    </div>
  );
}

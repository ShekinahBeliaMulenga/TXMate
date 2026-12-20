"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { errorMessage, requestJson } from "@/lib/client/api";
import type { StudentReport } from "@/lib/student-support";
import { REPLY_MAX, REPORT_CATEGORIES, reportStatusLabel } from "@/lib/support-report-rules";

const stamp = new Intl.DateTimeFormat("en-ZM", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Africa/Lusaka" });
const categoryLabel = (value: string) => REPORT_CATEGORIES.find((item) => item.value === value)?.label ?? "Something else";

type Bubble = { id: string; body: string; fromYou: boolean; createdAt: string };

/** A report as a conversation: what the person first wrote, then every reply in order. */
export function ReportChat({ report, onBack, onChanged }: { report: StudentReport; onBack: () => void; onChanged: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement | null>(null);

  const bubbles: Bubble[] = [{ id: "first", body: report.description, fromYou: true, createdAt: report.createdAt }, ...report.notes];

  // Keep the newest message in view when the chat opens and when a message arrives.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [bubbles.length]);

  async function send() {
    if (busy || !text.trim()) return;
    setBusy(true);
    setError("");
    try {
      await requestJson<{ ok?: boolean; error?: string }>(`/api/student/support/${encodeURIComponent(report.id)}/replies`, "Unable to send your message.", { method: "POST", body: JSON.stringify({ body: text }) });
      setText("");
      onChanged();
    } catch (cause) {
      setError(errorMessage(cause, "Unable to send your message."));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void send();
  }

  // Enter sends, Shift+Enter adds a new line.
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  }

  return (
    <section aria-label={`Report: ${report.title}`} className="flex min-h-[28rem] flex-col overflow-hidden rounded-2xl border border-[#e8e0d9] bg-white shadow-sm">
      <header className="flex items-center gap-2 border-b border-[#eee7e0] px-2 py-2">
        <button type="button" onClick={onBack} aria-label="Back to your reports" title="Back to your reports" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#6d6260] hover:bg-[#f4efea] focus-visible:outline-2 focus-visible:outline-[#7d1f2a]">
          <Icon name="arrowLeft" className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-[#282321]">{report.title}</h2>
          <p className="truncate text-[11px] text-[#81766f]">{categoryLabel(report.category)}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${report.canReply ? "bg-[#f5ecd9] text-[#7a5a12]" : "bg-[#e7f1ea] text-[#2f6b45]"}`}>{reportStatusLabel(report.status)}</span>
      </header>

      <div className="max-h-[55dvh] min-h-0 flex-1 space-y-1.5 overflow-y-auto bg-[#faf8f6] px-3 py-3" role="log" aria-live="polite" aria-label="Messages in this report">
        {bubbles.map((bubble) => (
          <div key={bubble.id} className={`flex ${bubble.fromYou ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] px-3 py-1.5 shadow-sm sm:max-w-[75%] ${bubble.fromYou ? "rounded-2xl rounded-br-md bg-[#7d1f2a] text-white" : "rounded-2xl rounded-bl-md border border-stone-200/80 bg-white text-stone-900"}`}>
              {!bubble.fromYou && <p className="text-[11px] font-semibold text-[#7d1f2a]">TXMate team</p>}
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{bubble.body}</p>
              <time dateTime={bubble.createdAt} className={`mt-0.5 block text-right text-[9.5px] tabular-nums ${bubble.fromYou ? "text-white/70" : "text-stone-400"}`}>{stamp.format(new Date(bubble.createdAt))}</time>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {report.canReply ? (
        <form onSubmit={submit} className="border-t border-[#eee5e0] bg-white px-3 pb-3 pt-2">
          {error && <p role="alert" className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}
          <div className="flex items-end gap-2">
            <label htmlFor={`reply-${report.id}`} className="sr-only">Message the TXMate team</label>
            <textarea
              id={`reply-${report.id}`}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={onKeyDown}
              maxLength={REPLY_MAX}
              rows={1}
              placeholder="Write a message"
              className="max-h-32 min-h-11 w-full resize-none rounded-2xl border border-stone-300 bg-[#faf8f7] px-3.5 py-2.5 text-base leading-5 text-stone-900 outline-none placeholder:text-stone-400 focus:border-[#7d1f2a] focus:bg-white focus:ring-2 focus:ring-[#7d1f2a]/10 sm:text-sm"
            />
            <button type="submit" disabled={busy || !text.trim()} aria-label={busy ? "Sending" : "Send message"} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#7d1f2a] text-white shadow-sm transition-colors hover:bg-[#681923] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7d1f2a] disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400">
              <Icon name="arrow" className={`h-5 w-5 ${busy ? "animate-pulse" : ""}`} />
            </button>
          </div>
        </form>
      ) : (
        <p className="border-t border-[#eee5e0] bg-white px-4 py-3 text-xs text-[#756b65]">This report is {reportStatusLabel(report.status).toLowerCase()}. If the problem is still happening, send a new report.</p>
      )}
    </section>
  );
}

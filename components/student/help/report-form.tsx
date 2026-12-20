"use client";

import { useState, type FormEvent } from "react";
import { errorMessage, requestJson } from "@/lib/client/api";
import { REPORT_CATEGORIES, REPORT_TEXT_MAX, REPORT_TITLE_MAX, type ReportCategory } from "@/lib/support-report-rules";

const FIELD = "w-full rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-[#7d1f2a] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/20";

/** The form for telling the TXMate team about a problem. Calls `onSent` once it has been saved. */
export function ReportForm({ onSent }: { onSent: (id?: string) => void }) {
  const [category, setCategory] = useState<ReportCategory>("TECHNICAL");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setSent(false);
    try {
      const body = await requestJson<{ id?: string; error?: string }>("/api/student/support", "Unable to send your report.", {
        method: "POST",
        body: JSON.stringify({ category, title, description }),
      });
      setTitle("");
      setDescription("");
      setSent(true);
      onSent(body.id);
    } catch (cause) {
      setError(errorMessage(cause, "Unable to send your report."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-[#e8e0d9] bg-white p-4" aria-labelledby="report-heading">
      <h2 id="report-heading" className="text-lg font-semibold text-[#282321]">Report a problem</h2>
      <p className="mt-1 text-[13px] leading-5 text-[#756b65]">Tell us what went wrong. The TXMate team will review it, and any reply appears under Your reports on this page.</p>

      <label htmlFor="report-category" className="mt-3 block text-xs font-medium text-stone-700">What is it about?</label>
      <select id="report-category" value={category} onChange={(event) => setCategory(event.target.value as ReportCategory)} className={`${FIELD} mt-1 h-10`}>
        {REPORT_CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
      </select>

      <label htmlFor="report-title" className="mt-3 block text-xs font-medium text-stone-700">Short title</label>
      <input id="report-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={REPORT_TITLE_MAX} required className={`${FIELD} mt-1 h-10`} />

      <label htmlFor="report-description" className="mt-3 block text-xs font-medium text-stone-700">What happened?</label>
      <textarea id="report-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={REPORT_TEXT_MAX} required rows={5} placeholder="Include the page you were on and what you expected to happen." className={`${FIELD} mt-1 py-2 leading-5`} />

      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}
      {sent && <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">Report sent. If the team replies, you will see a notification.</p>}

      <button type="submit" disabled={busy || title.trim().length < 3 || description.trim().length < 10} className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-[#7d1f2a] px-4 text-[13px] font-semibold text-white transition hover:bg-[#661923] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7d1f2a] sm:w-auto">
        {busy ? "Sending…" : "Send report"}
      </button>
    </form>
  );
}

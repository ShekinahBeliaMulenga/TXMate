"use client";

import { useEffect, useMemo, useState } from "react";
import { readJson } from "@/lib/client/read-json";
import Sheet from "./sheet";
import { Avatar, CheckIcon, Glyph, PrimaryButton, formatRange } from "./session-ui";
import type { GroupSheetRow } from "@/lib/session-lifecycle-types";

const TIME_ZONE_LABEL = "Africa/Lusaka";
// Zambia is UTC+2 all year (no daylight saving), so a typed local time converts with a fixed offset.
const ZAMBIA_OFFSET = "+02:00";

type Skipped = { sessionId: string; studentName: string; reason: string };
type Slot = { start: string; end: string; timezone: string; localDate: string | null; localStart: string | null; localEnd: string | null };
type ApiBody = { message?: string; error?: string; created?: number; skipped?: Skipped[] };

/** "2026-11-16" becomes "Mon, 16 Nov". The date is already local to the Academic Mate, so it is read as a calendar date. */
function dayOptionLabel(value: string): string {
  const [y, m, d] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Choose students of one group session and offer them all the same new time. Each answers separately. */
export default function GroupReschedulePanel({ groupId, rows, scheduledStart, scheduledEnd, onCancel, onSent }: {
  groupId: string;
  /** Students who can still be moved. */
  rows: GroupSheetRow[];
  scheduledStart: string;
  scheduledEnd: string;
  onCancel: () => void;
  onSent: () => void | Promise<void>;
}) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(rows.map((row) => row.sessionId)));
  const [when, setWhen] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsState, setSlotsState] = useState<"loading" | "ready" | "error">("loading");
  const [day, setDay] = useState("");
  const [picked, setPicked] = useState("");
  const [manual, setManual] = useState(false);
  const [reason, setReason] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [skipped, setSkipped] = useState<Skipped[]>([]);
  // Set when some students got the proposal and others could not be included.
  const [partial, setPartial] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch(`/api/student/academic-mate/session-groups/${encodeURIComponent(groupId)}/reschedule`, { cache: "no-store", signal: controller.signal });
        const body = (await readJson(response)) as { slots?: Slot[]; error?: string };
        if (!response.ok) throw new Error(body.error || "Unable to load available times.");
        setSlots(Array.isArray(body.slots) ? body.slots : []);
        setSlotsState("ready");
      } catch {
        if (!controller.signal.aborted) setSlotsState("error");
      }
    })();
    return () => controller.abort();
  }, [groupId]); // eslint-disable-line react-hooks/set-state-in-effect

  const days = useMemo(() => [...new Set(slots.map((slot) => slot.localDate).filter((value): value is string => Boolean(value)))], [slots]);
  const activeDay = day || days[0] || "";
  const daySlots = useMemo(() => slots.filter((slot) => slot.localDate === activeDay), [slots, activeDay]);
  const manualMode = manual || slotsState === "error" || (slotsState === "ready" && slots.length === 0);

  const chosen = useMemo(() => rows.filter((row) => selected.has(row.sessionId)), [rows, selected]);
  const needle = query.trim().toLowerCase();
  const visibleRows = useMemo(() => (needle ? rows.filter((row) => row.studentName.toLowerCase().includes(needle)) : rows), [rows, needle]);
  const allSelected = visibleRows.length > 0 && visibleRows.every((row) => selected.has(row.sessionId));
  const toggle = (id: string) => setSelected((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  // "Select all" acts on the students the search currently shows.
  const toggleAll = () => setSelected((current) => { const next = new Set(current); for (const row of visibleRows) { if (allSelected) next.delete(row.sessionId); else next.add(row.sessionId); } return next; });

  async function submit() {
    if (busy) return;
    setError(""); setSkipped([]); setPartial("");
    const proposed = manualMode ? new Date(`${when}:00${ZAMBIA_OFFSET}`) : new Date(picked);
    if ((manualMode ? !when : !picked) || Number.isNaN(proposed.getTime())) { setError("Choose the new date and time."); return; }
    if (proposed.getTime() <= Date.now()) { setError("Choose a time in the future."); return; }
    if (proposed.getTime() === new Date(scheduledStart).getTime()) { setError("Choose a different time from the current one."); return; }
    if (chosen.length === 0) { setError("Choose at least one student."); return; }

    setBusy(true);
    try {
      const response = await fetch(`/api/student/academic-mate/session-groups/${encodeURIComponent(groupId)}/reschedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionIds: chosen.map((row) => row.sessionId), proposedStart: proposed.toISOString(), reason: reason.trim() }),
      });
      const body = (await readJson(response)) as ApiBody;
      if (!response.ok) {
        setError(body.error || "We couldn't send the proposals.");
        setSkipped(Array.isArray(body.skipped) ? body.skipped : []);
        return;
      }
      const left = Array.isArray(body.skipped) ? body.skipped : [];
      if (left.length > 0) { setSkipped(left); setPartial(body.message || "Some students could not be included."); await onSent(); return; }
      await onSent();
      onCancel();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't send the proposals.");
    } finally {
      setBusy(false);
    }
  }

  const partiallySent = partial !== "";

  const footer = (
    <div className="flex items-center justify-end gap-2">
      <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50">{partiallySent ? "Close" : "Cancel"}</button>
      {!partiallySent && <PrimaryButton onClick={() => void submit()} disabled={busy || chosen.length === 0} className="min-h-9! px-3! text-xs!">{busy ? "Sending…" : `Propose to ${chosen.length} ${chosen.length === 1 ? "student" : "students"}`}</PrimaryButton>}
    </div>
  );

  return (
    <Sheet label="Move students to a new time" onClose={() => { if (!busy) onCancel(); }} footer={footer}>
    <div className="px-4 pb-4 pt-5 sm:px-6">
      <h2 id="group-move-title" className="pr-12 text-lg font-semibold leading-6">Move students to a new time</h2>
      <p className="mt-1 text-xs leading-5 text-[#756b65]">Now {formatRange(scheduledStart, scheduledEnd)}. Each student you choose gets the same proposal and answers for themselves. Nothing changes until they accept.</p>

      <div className="relative mt-3">
        <label htmlFor="group-move-search" className="sr-only">Search students</label>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a8e86]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m15.5 15.5 4.2 4.2" /></svg>
        <input id="group-move-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search students" autoComplete="off" className="h-10 w-full rounded-lg border border-[#e2d8d0] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#7d1f2a] focus:ring-2 focus:ring-[#7d1f2a]/20" />
      </div>

      <div className="mt-2 flex items-center justify-between">
        <p className="text-xs font-semibold text-[#584c45]">Students <span className="font-normal text-[#9a8e86]">· {chosen.length} of {rows.length} selected</span></p>
        <button type="button" onClick={toggleAll} disabled={visibleRows.length === 0} className="inline-flex min-h-9 items-center rounded-full px-3 text-xs font-semibold text-[#7d1f2a] hover:bg-[#f4e5e2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 disabled:opacity-40">{allSelected ? "Clear all" : needle ? "Select shown" : "Select all"}</button>
      </div>
      {visibleRows.length === 0 && <p role="status" className="rounded-lg bg-white px-3 py-3 text-center text-xs text-[#81766f] ring-1 ring-[#e8e0d9]">No students match &ldquo;{query.trim()}&rdquo;.</p>}
      <ul className="mt-1 max-h-52 divide-y divide-[#f1eae5] overflow-y-auto rounded-lg bg-white ring-1 ring-[#e8e0d9] empty:hidden">
        {visibleRows.map((row) => {
          const on = selected.has(row.sessionId);
          return (
            <li key={row.sessionId}>
              <label className="flex min-h-9 cursor-pointer items-center gap-2.5 px-2.5 py-1 hover:bg-[#faf7f5]">
                <input type="checkbox" checked={on} onChange={() => toggle(row.sessionId)} className="peer sr-only" />
                <span aria-hidden="true" className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 transition peer-focus-visible:ring-2 peer-focus-visible:ring-[#7d1f2a]/40 ${on ? "border-[#7d1f2a] bg-[#7d1f2a] text-white" : "border-[#d3c9c1] bg-white text-transparent"}`}><CheckIcon className="h-3 w-3" /></span>
                <Avatar name={row.studentName} image={row.studentImage} size={24} />
                <span className="min-w-0 flex-1 truncate text-[13px] leading-5">{row.studentName}</span>
              </label>
            </li>
          );
        })}
      </ul>

      {slotsState === "loading" && <div role="status" aria-busy="true" className="mt-3 h-20 animate-pulse rounded-xl bg-[#f4f0ec] motion-reduce:animate-none"><span className="sr-only">Loading available times…</span></div>}

      {!manualMode && slotsState === "ready" && (
        <div className="mt-3">
          <label htmlFor="group-move-day" className="mb-1 block text-xs font-semibold text-stone-700">Day</label>
          <select id="group-move-day" value={activeDay} onChange={(event) => { setDay(event.target.value); setPicked(""); }} className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm font-medium focus:border-[#7d1f2a] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/30">
            {days.map((value) => <option key={value} value={value}>{dayOptionLabel(value)}</option>)}
          </select>
          <p id="group-move-time-label" className="mb-1.5 mt-3 text-xs font-semibold text-stone-700">Start time</p>
          <div role="group" aria-labelledby="group-move-time-label" className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
            {daySlots.map((slot) => {
              const on = slot.start === picked;
              return <button key={slot.start} type="button" aria-pressed={on} onClick={() => setPicked(slot.start)} className={`rounded-lg border px-3 py-2 text-xs font-semibold tabular-nums transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 ${on ? "border-[#7d1f2a] bg-[#f4e5e2] text-[#7d1f2a]" : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"}`}>{slot.localStart}–{slot.localEnd}</button>;
            })}
          </div>
          <p className="mt-2 text-[11px] leading-4 text-[#9a8e86]">These are your free times for this course. Each student&apos;s own timetable is checked when you send.</p>
          <button type="button" onClick={() => setManual(true)} className="mt-1 inline-flex min-h-9 items-center text-xs font-semibold text-[#7d1f2a] underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">Pick a different time</button>
        </div>
      )}

      {manualMode && slotsState !== "loading" && (
        <div className="mt-3">
          {slotsState === "error" && <p className="mb-2 text-xs text-amber-900">We couldn&apos;t load your free times, so enter one yourself.</p>}
          {slotsState === "ready" && slots.length === 0 && <p className="mb-2 text-xs text-[#756b65]">You have no free times set for this course in the next 30 days, so enter one yourself.</p>}
          <label htmlFor="group-move-time" className="block text-xs font-medium text-stone-700">New date and time ({TIME_ZONE_LABEL})</label>
          <input id="group-move-time" type="datetime-local" step={300} value={when} onChange={(event) => setWhen(event.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-[#7d1f2a] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/30" />
          {manual && slots.length > 0 && <button type="button" onClick={() => setManual(false)} className="mt-1 inline-flex min-h-9 items-center text-xs font-semibold text-[#7d1f2a] underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">Back to free times</button>}
        </div>
      )}

      <label htmlFor="group-move-reason" className="mt-3 block text-xs font-medium text-stone-700">Reason (optional)</label>
      <textarea id="group-move-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={2} placeholder="For example: I have a clash at the original time." className="mt-1 w-full resize-none rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-[#7d1f2a] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/30" />

      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">{error}</p>}
      {partial && <p role="status" className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">{partial}</p>}
      {skipped.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-[#6d6260]">
          {skipped.map((item) => <li key={item.sessionId}><span className="font-semibold text-[#584c45]">{item.studentName}:</span> {item.reason}</li>)}
        </ul>
      )}

    </div>
    </Sheet>
  );
}

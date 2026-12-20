"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ConfirmSheet from "@/components/student/confirm-sheet";
import Sheet from "@/components/student/sheet";
import { StatusDot } from "@/components/ui/status-dot";
import { readJsonOrNull } from "@/lib/client/read-json";
import { EARLIEST_GRADUATION_YEAR, MAX_YEARS_UNTIL_GRADUATION, zambiaYear } from "@/lib/graduate-rules";
import { MAX_STATUS_FILES, STATUS_NOTE_MAX, proofHintFor, proofKindsForTarget, statusChangeSummary, statusTargetLabel, type ChangeTarget } from "@/lib/status-change-rules";
import { studentStatusTone } from "@/lib/status-dot";
import { EVIDENCE_LABEL, MAX_FILE_BYTES, type EvidenceKind } from "@/lib/verification-evidence";
import { FOCUS, Icon, InfoNote, INPUT, LABEL, Panel } from "./settings-ui";

type State = {
  status: string;
  graduationYear: number | null;
  targets: ChangeTarget[];
  reminder: boolean;
  pending: { id: string; toStatus: ChangeTarget; graduationYear: number; note: string | null; createdAt: string; documents: { id: string; kind: EvidenceKind }[] } | null;
  rejected: { toStatus: ChangeTarget; graduationYear: number; reason: string | null; reviewedAt: string | null } | null;
};

const STATUS_LABEL: Record<string, string> = { ACTIVE: "Active", COMPLETED: "Awaiting graduation", GRADUATED: "Graduate", SUSPENDED: "Suspended", WITHDRAWN: "Withdrawn" };
const PRIMARY = `inline-flex h-11 items-center justify-center rounded-xl bg-[#7d1f2a] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#681923] disabled:cursor-wait disabled:opacity-60 ${FOCUS}`;
const QUIET = `inline-flex h-11 items-center justify-center rounded-xl bg-[#f3efeb] px-5 text-sm font-semibold text-[#4e4742] transition hover:bg-[#ebe5df] disabled:opacity-60 ${FOCUS}`;
const SENT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

function yearsFor(target: ChangeTarget, now: number): number[] {
  if (target === "COMPLETED") return Array.from({ length: MAX_YEARS_UNTIL_GRADUATION + 1 }, (_, i) => now + i);
  return Array.from({ length: Math.min(40, now - EARLIEST_GRADUATION_YEAR + 1) }, (_, i) => now - i);
}

/** The "Student status" screen in Settings: shows the current status and sends a change request with proof. */
export default function StatusSection() {
  const [state, setState] = useState<State | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/student/status-request", { cache: "no-store" });
      const data = await readJsonOrNull<State>(response);
      if (!response.ok || !data) throw new Error("load");
      setState(data); setFailed(false);
    } catch { setFailed(true); }
  }, []);
  // Loads the request state on mount; state is set once the response arrives.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  async function withdraw() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/student/status-request", { method: "DELETE" });
      const body = await readJsonOrNull<{ error?: string }>(response);
      if (!response.ok) throw new Error(body?.error || "We could not withdraw your request.");
      setConfirmWithdraw(false);
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : "We could not withdraw your request."); }
    finally { setBusy(false); }
  }

  if (failed && !state) {
    return (
      <Panel>
        <p role="alert" className="text-[13px] text-[#6d6260]">We could not load your status.</p>
        <button type="button" onClick={() => void load()} className={`${QUIET} mt-3`}>Try again</button>
      </Panel>
    );
  }
  if (!state) return <div className="h-40 animate-pulse rounded-xl bg-white motion-reduce:animate-none" aria-hidden="true" />;

  const { pending, rejected } = state;
  const label = STATUS_LABEL[state.status] ?? state.status;

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#f6f3f0]"><StatusDot tone={studentStatusTone(state.status)} size="lg" decorative /></span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#7a6f6a]">Your status now</p>
            <p className="text-[15px] font-semibold text-[#282321]">{label}{state.graduationYear && state.status !== "ACTIVE" ? <span className="font-normal text-[#6d6260]"> · {state.graduationYear}</span> : null}</p>
          </div>
        </div>
      </Panel>

      {pending ? (
        <Panel>
          <h2 className="text-sm font-semibold text-[#282321]">Your request is being reviewed</h2>
          <p className="mt-1 text-[13px] leading-5 text-[#6d6260]">{statusChangeSummary(pending.toStatus, pending.graduationYear)}. Sent on {SENT.format(new Date(pending.createdAt))}. We will notify you when an admin decides. Your status stays as it is until then.</p>
          <ul className="mt-3 space-y-1.5">
            {pending.documents.map((doc) => (
              <li key={doc.id} className="flex items-center gap-2 rounded-lg bg-[#f7f4f1] px-3 py-2 text-[13px] text-[#4e4742]"><Icon name="check" className="h-4 w-4 text-[#7d1f2a]" />{EVIDENCE_LABEL[doc.kind]}</li>
            ))}
          </ul>
          <button type="button" onClick={() => { setError(""); setConfirmWithdraw(true); }} className={`${QUIET} mt-4`}>Withdraw request</button>
        </Panel>
      ) : state.targets.length > 0 ? (
        <Panel>
          {rejected ? (
            <div role="status" className="mb-4 rounded-lg bg-[#fbf3f1] px-3 py-2.5 text-[13px] leading-5 text-[#5a1b22]">
              <p className="font-semibold">Your last request was not approved</p>
              <p className="mt-0.5">{rejected.reason ?? "Check your documents and send them again."}</p>
            </div>
          ) : null}
          {state.reminder ? <p className="mb-4 text-[13px] leading-5 text-[#3f3734]">The year you expected to graduate ({state.graduationYear}) has passed. If you have graduated, update your status so your profile is correct.</p> : null}
          <p className="text-[13px] leading-5 text-[#6d6260]">{state.status === "COMPLETED" ? "Have you graduated?" : "Finished your programme?"} Send proof and an admin will update the status shown on your profile.</p>
          <button type="button" onClick={() => setOpen(true)} className={`${PRIMARY} mt-4`}>{rejected ? "Send a new request" : "Update my status"}</button>
        </Panel>
      ) : (
        <InfoNote>Nothing to update. Your status changes only when it moves forward, and {label} is as far as it goes.</InfoNote>
      )}

      <InfoNote>Your status shows on your profile as a coloured dot. It changes only after an admin has checked your proof.</InfoNote>

      {open ? <RequestSheet state={state} onClose={() => setOpen(false)} onSent={async () => { setOpen(false); await load(); }} /> : null}
      {confirmWithdraw ? (
        <ConfirmSheet title="Withdraw this request?" message="Your documents will be deleted and your status stays as it is. You can send a new request later." confirmLabel="Withdraw" busyLabel="Withdrawing…" busy={busy} error={error} onConfirm={() => void withdraw()} onClose={() => setConfirmWithdraw(false)} />
      ) : null}
    </div>
  );
}

type Slot = { kind: EvidenceKind | ""; file: File | null };
/** What the pop-up is showing: the form itself, or a list to pick from. */
type View = { name: "form" } | { name: "year" } | { name: "kind"; slot: number };

function RequestSheet({ state, onClose, onSent }: { state: State; onClose: () => void; onSent: () => Promise<void> }) {
  const now = useMemo(() => zambiaYear(new Date()), []);
  const [view, setView] = useState<View>({ name: "form" });
  const [target, setTarget] = useState<ChangeTarget>(state.targets[0]);
  const [year, setYear] = useState("");
  const [note, setNote] = useState("");
  const [slots, setSlots] = useState<Slot[]>([{ kind: "", file: null }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInputs = useRef<(HTMLInputElement | null)[]>([]);
  const kinds = proofKindsForTarget(target);
  const years = useMemo(() => yearsFor(target, now), [target, now]);

  function changeTarget(next: ChangeTarget) {
    setTarget(next); setYear("");
    setSlots((current) => current.map((slot) => ({ ...slot, kind: "" })));
  }
  const setSlot = (index: number, patch: Partial<Slot>) => setSlots((current) => current.map((slot, i) => (i === index ? { ...slot, ...patch } : slot)));
  function removeSlot(index: number) {
    const input = fileInputs.current[index];
    if (input) input.value = "";
    setSlots((current) => (current.length === 1 ? [{ kind: "", file: null }] : current.filter((_, i) => i !== index)));
  }

  async function submit() {
    if (busy) return;
    setError("");
    if (!year) { setError(target === "GRADUATED" ? "Choose the year you graduated." : "Choose the year you expect to graduate."); return; }
    const used = slots.filter((slot) => slot.file);
    if (used.length === 0) { setError(proofHintFor(target)); return; }
    if (used.some((slot) => !slot.kind)) { setError("Choose which document each file is."); return; }
    if (used.some((slot) => (slot.file?.size ?? 0) > MAX_FILE_BYTES)) { setError("Each file can be up to 5 MB."); return; }
    const form = new FormData();
    form.set("toStatus", target); form.set("graduationYear", year); form.set("note", note);
    for (const slot of used) { form.append("kind", slot.kind); form.append("file", slot.file as File); }
    setBusy(true);
    try {
      const response = await fetch("/api/student/status-request", { method: "POST", body: form });
      const body = await readJsonOrNull<{ error?: string }>(response);
      if (!response.ok) throw new Error(body?.error || "We could not send your request. Try again.");
      await onSent();
    } catch (err) { setError(err instanceof Error ? err.message : "We could not send your request. Try again."); }
    finally { setBusy(false); }
  }

  if (view.name !== "form") {
    const picking = view;
    const title = picking.name === "year" ? (target === "GRADUATED" ? "Year you graduated" : "Year you expect to graduate") : "Which document is this?";
    const done = () => setView({ name: "form" });
    return (
      <Sheet label={title} onClose={done} footer={<button type="button" onClick={done} className={`${QUIET} w-full`}>Back</button>}>
        <div className="px-5 pb-5 pt-6 sm:px-6">
          <h2 className="pr-8 text-lg font-semibold tracking-tight text-[#241f1c]">{title}</h2>
          {picking.name === "year" ? (
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
              {years.map((value) => <PickButton key={value} selected={year === String(value)} onPick={() => { setYear(String(value)); done(); }}>{value}</PickButton>)}
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {kinds.map((kind) => <PickButton key={kind} wide selected={slots[picking.slot]?.kind === kind} onPick={() => { setSlot(picking.slot, { kind }); done(); }}>{EVIDENCE_LABEL[kind]}</PickButton>)}
            </div>
          )}
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet
      label="Update my status"
      onClose={onClose}
      footer={
        <div className="space-y-2">
          {error ? <p role="alert" className="text-center text-[13px] text-[#a3262f]">{error}</p> : null}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={onClose} disabled={busy} className={QUIET}>Cancel</button>
            <button type="button" onClick={() => void submit()} disabled={busy} className={PRIMARY}>{busy ? "Sending…" : "Send for review"}</button>
          </div>
        </div>
      }
    >
      <div className="space-y-5 px-5 pb-5 pt-6 sm:px-6">
        <h2 className="pr-8 text-lg font-semibold tracking-tight text-[#241f1c]">Update my status</h2>

        {state.targets.length > 1 ? (
          <fieldset>
            <legend className={LABEL}>New status</legend>
            <div className="mt-2 space-y-2">
              {state.targets.map((option) => {
                const selected = target === option;
                return (
                  <label key={option} className={`flex cursor-pointer items-start gap-3 rounded-xl px-3.5 py-3 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#7d1f2a]/40 ${selected ? "bg-[#fdf6f7] ring-1 ring-[#7d1f2a]" : "bg-white ring-1 ring-[#e2d9d0] hover:bg-[#faf8f6]"}`}>
                    <input type="radio" name="status-target" checked={selected} onChange={() => changeTarget(option)} className="sr-only" />
                    <span aria-hidden="true" className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${selected ? "border-[#7d1f2a]" : "border-[#c9bdb4]"}`}>{selected ? <span className="h-2.5 w-2.5 rounded-full bg-[#7d1f2a]" /> : null}</span>
                    <span><span className="block text-sm font-semibold text-[#282321]">{statusTargetLabel(option)}</span><span className="mt-0.5 block text-[13px] leading-5 text-[#7a6f6a]">{option === "GRADUATED" ? "I have graduated." : "My results are out and I am waiting to graduate."}</span></span>
                  </label>
                );
              })}
            </div>
          </fieldset>
        ) : null}

        <div>
          <p className={LABEL}>{target === "GRADUATED" ? "Year you graduated" : "Year you expect to graduate"}</p>
          <button type="button" onClick={() => setView({ name: "year" })} className={`${INPUT} mt-2 flex items-center justify-between text-left`}>
            <span className={year ? "" : "text-[#a79b95]"}>{year || "Choose a year"}</span>
            <Icon name="chevronRight" className="h-4 w-4 text-[#7d1f2a]" />
          </button>
        </div>

        <div>
          <p className={LABEL}>Proof</p>
          <p className="mt-1 text-[11px] leading-4 text-[#7a6f6a]">{proofHintFor(target)} A JPG, PNG, WebP or PDF, up to 5 MB each. Only the admins who review it can open it, and it is deleted after the decision.</p>
          <div className="mt-3 space-y-3">
            {slots.map((slot, index) => (
              <div key={index} className="rounded-xl bg-[#f7f4f1] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-semibold text-[#4e4742]">Document {index + 1}</p>
                  {slot.kind || slot.file || slots.length > 1 ? <button type="button" onClick={() => removeSlot(index)} className={`rounded-md px-2 py-1 text-[12px] font-semibold text-[#a3262f] hover:bg-[#fbeaea] ${FOCUS}`}>Remove</button> : null}
                </div>
                <button type="button" onClick={() => setView({ name: "kind", slot: index })} className={`${INPUT} mt-2 flex items-center justify-between bg-white text-left`}>
                  <span className={slot.kind ? "" : "text-[#a79b95]"}>{slot.kind ? EVIDENCE_LABEL[slot.kind] : "Choose the document"}</span>
                  <Icon name="chevronRight" className="h-4 w-4 text-[#7d1f2a]" />
                </button>
                <input ref={(element) => { fileInputs.current[index] = element; }} type="file" aria-label={`Document ${index + 1} file`} accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => setSlot(index, { file: event.target.files?.[0] ?? null })} className="sr-only" />
                <button type="button" onClick={() => fileInputs.current[index]?.click()} className={`${INPUT} mt-2 flex items-center gap-2 bg-white text-left`}>
                  <Icon name="upload" className="h-4 w-4 shrink-0 text-[#7d1f2a]" />
                  <span className={`min-w-0 flex-1 truncate ${slot.file ? "" : "text-[#a79b95]"}`}>{slot.file ? slot.file.name : "Choose a file"}</span>
                  {slot.file ? <span className="shrink-0 text-[11px] text-[#7a6f6a]">{(slot.file.size / (1024 * 1024)).toFixed(1)} MB</span> : null}
                </button>
              </div>
            ))}
          </div>
          {slots.length < MAX_STATUS_FILES ? <button type="button" onClick={() => setSlots((current) => [...current, { kind: "", file: null }])} className={`mt-3 rounded-md text-[13px] font-semibold text-[#7d1f2a] hover:underline ${FOCUS}`}>Add another document</button> : null}
        </div>

        <div>
          <label htmlFor="status-note" className={LABEL}>Note for the reviewer <span className="font-normal text-[#8a7f7a]">(optional)</span></label>
          <textarea id="status-note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={STATUS_NOTE_MAX} rows={3} className={`${INPUT} mt-2 resize-none`} />
        </div>
      </div>
    </Sheet>
  );
}

function PickButton({ children, selected, onPick, wide = false }: { children: React.ReactNode; selected: boolean; onPick: () => void; wide?: boolean }) {
  return (
    <button type="button" onClick={onPick} aria-pressed={selected} className={`${wide ? "flex w-full items-center justify-between px-4 text-left" : "px-2 text-center"} h-11 rounded-xl text-sm font-semibold transition ${FOCUS} ${selected ? "bg-[#7d1f2a] text-white" : "bg-white text-[#282321] ring-1 ring-[#e2d9d0] hover:bg-[#faf8f6]"}`}>
      {children}
      {wide && selected ? <Icon name="check" className="h-4 w-4" /> : null}
    </button>
  );
}

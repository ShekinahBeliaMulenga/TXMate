"use client";

import { useCallback, useEffect, useState } from "react";
import { statusChangeSummary, statusTargetLabel, STATUS_REJECTION_REASONS, type ChangeTarget } from "@/lib/status-change-rules";
import { studentStatusLabel } from "@/lib/status-dot";
import { EVIDENCE_LABEL, type EvidenceKind } from "@/lib/verification-evidence";
import { GhostButton, PrimaryButton, Tabs } from "./admin-controls";
import { Badge, EmptyState, Panel, TABLE } from "./admin-ui";
import { getJson, sendJson } from "./api-client";
import EvidencePreview from "./evidence-preview";

type Filter = "PENDING" | "DECIDED";
type Item = { id: string; state: string; fromStatus: string; toStatus: string; graduationYear: number; createdAt: string; reviewedAt: string | null; studentName: string; studentId: string; university: string; programme: string; documents: number };
type Detail = {
  id: string; state: "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN"; fromStatus: string; toStatus: string; graduationYear: number; note: string | null; decisionReason: string | null;
  createdAt: string; reviewedAt: string | null; reviewedBy: string | null; own: boolean;
  student: { name: string; email: string; studentId: string; status: string; graduationYear: number | null; university: string; programme: string };
  documents: { id: string; kind: EvidenceKind; contentType: string; sizeBytes: number; createdAt: string }[];
};

const WHEN = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const when = (value: string) => { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : WHEN.format(date); };
const size = (bytes: number) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const kindOf = (type: string) => (type === "application/pdf" ? "PDF" : type.replace("image/", "").toUpperCase());
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40";

export default function StatusRequestsQueue() {
  const [filter, setFilter] = useState<Filter>("PENDING");
  const [items, setItems] = useState<Item[] | null>(null);
  const [waiting, setWaiting] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async (which: Filter) => {
    try {
      const data = await getJson<{ items: Item[]; waiting: number }>(`/api/admin/status-requests?filter=${which}`);
      setItems(data.items); setWaiting(data.waiting); setError("");
    } catch { setError("We could not load the requests. Try again."); setItems([]); }
  }, []);

  // The list is cleared when the tab changes (below), so this only fetches. State is set when the answer arrives.
  useEffect(() => {
    let current = true;
    getJson<{ items: Item[]; waiting: number }>(`/api/admin/status-requests?filter=${filter}`).then(
      (data) => { if (current) { setItems(data.items); setWaiting(data.waiting); setError(""); } },
      () => { if (current) { setError("We could not load the requests. Try again."); setItems([]); } },
    );
    return () => { current = false; };
  }, [filter]);

  const changeFilter = (next: Filter) => { setFilter(next); setItems(null); setSelected(null); };

  return (
    <div className="space-y-5">
      <Tabs label="Requests" value={filter} onChange={changeFilter} tabs={[{ id: "PENDING", label: "Waiting", count: waiting }, { id: "DECIDED", label: "Decided" }]} />
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">{error}</p>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
        <Panel>
          {items === null ? (
            <p className="px-4 py-10 text-center text-sm text-[#6b635d]">Loading…</p>
          ) : items.length === 0 ? (
            <EmptyState icon="graduation" title={filter === "PENDING" ? "Nothing is waiting" : "No decisions yet"} hint={filter === "PENDING" ? "New requests from students appear here." : "Approved and rejected requests appear here."} />
          ) : (
            <div className={TABLE.wrap}>
              <table className={TABLE.table}>
                <thead><tr><th className={TABLE.th}>Student</th><th className={TABLE.th}>Request</th><th className={`${TABLE.th} ${TABLE.hide}`}>Sent</th></tr></thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className={`${TABLE.row} ${selected === item.id ? "bg-[#faf5f2]" : ""}`}>
                      <td className={TABLE.td}>
                        <button type="button" onClick={() => setSelected(item.id)} aria-current={selected === item.id} className={`text-left ${FOCUS} rounded`}>
                          <span className="block font-medium">{item.studentName}</span>
                          <span className="block text-xs text-[#6b635d]">{item.studentId} · {item.university}</span>
                        </button>
                      </td>
                      <td className={TABLE.td}>
                        <span className="block text-[13px]">{statusChangeSummary(item.toStatus as ChangeTarget, item.graduationYear)}</span>
                        {filter === "DECIDED" && <Badge tone={item.state === "APPROVED" ? "success" : "danger"}>{item.state === "APPROVED" ? "Approved" : "Rejected"}</Badge>}
                      </td>
                      <td className={`${TABLE.td} ${TABLE.hide} text-[13px] text-[#6b635d]`}>{when(item.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        {selected ? <RequestDetail key={selected} id={selected} onDecided={async () => { await load(filter); setSelected(null); }} /> : (
          <div className="hidden rounded-lg border border-dashed border-[#d9d3cc] p-8 text-center text-sm text-[#6b635d] lg:block">Select a request to read its documents.</div>
        )}
      </div>
    </div>
  );
}

function RequestDetail({ id, onDecided }: { id: string; onDecided: () => Promise<void> }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [previewing, setPreviewing] = useState<Detail["documents"][number] | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const closePreview = useCallback(() => setPreviewing(null), []);
  const base = `/api/admin/status-requests/${encodeURIComponent(id)}`;

  useEffect(() => {
    let cancelled = false;
    getJson<Detail>(base).then((data) => { if (!cancelled) setDetail(data); }).catch(() => { if (!cancelled) setError("We could not load this request."); });
    return () => { cancelled = true; };
  }, [base]);

  async function decide(decision: "APPROVED" | "REJECTED") {
    if (busy) return;
    setBusy(true); setError("");
    const result = await sendJson(base, "PATCH", { decision, reason });
    if (!result.ok) { setError(result.message); setBusy(false); return; }
    await onDecided();
  }

  if (error && !detail) return <Panel><p role="alert" className="px-4 py-6 text-sm text-red-800">{error}</p></Panel>;
  if (!detail) return <Panel><p className="px-4 py-10 text-center text-sm text-[#6b635d]">Loading…</p></Panel>;
  const target = detail.toStatus as ChangeTarget;
  const open = detail.state === "PENDING" && !detail.own;

  return (
    <Panel title={detail.student.name}>
      <div className="space-y-5 p-4 text-sm">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
          <dt className="text-[#6b635d]">Email</dt><dd className="break-all">{detail.student.email}</dd>
          <dt className="text-[#6b635d]">Student ID</dt><dd>{detail.student.studentId}</dd>
          <dt className="text-[#6b635d]">University</dt><dd>{detail.student.university}</dd>
          <dt className="text-[#6b635d]">Programme</dt><dd>{detail.student.programme}</dd>
          <dt className="text-[#6b635d]">Shown now as</dt><dd>{studentStatusLabel(detail.student.status)}</dd>
        </dl>
        <div className="rounded-lg bg-[#faf8f6] p-3">
          <p className="text-xs font-semibold text-[#6b635d]">Asking to be shown as</p>
          <p className="mt-0.5 font-medium">{statusTargetLabel(target)}, {target === "GRADUATED" ? "graduated in" : "expected in"} {detail.graduationYear}</p>
          {detail.note && <p className="mt-2 whitespace-pre-wrap text-[13px] text-[#3a332f]">{detail.note}</p>}
          <p className="mt-2 text-xs text-[#6b635d]">Sent {when(detail.createdAt)}</p>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#6b635d]">Documents</p>
          <p className="mt-0.5 text-xs text-[#6b635d]">Each time you open a document it is recorded in the audit log. Check that the name matches the student, and the year matches the request.</p>
          <ul className="mt-2 space-y-2">
            {detail.documents.map((doc) => (
              <li key={doc.id} className="flex items-center justify-between gap-3 rounded-lg border border-[#e4dfd9] bg-white px-3 py-2.5">
                <span><span className="block font-medium">{EVIDENCE_LABEL[doc.kind]}</span><span className="block text-xs text-[#6b635d]">{kindOf(doc.contentType)} · {size(doc.sizeBytes)}</span></span>
                <GhostButton onClick={() => setPreviewing(doc)} className="h-9 px-3 text-[13px]">View</GhostButton>
              </li>
            ))}
            {detail.documents.length === 0 && <li className="text-[13px] text-[#6b635d]">No documents are on file. They are deleted a short while after a decision.</li>}
          </ul>
        </div>

        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-800">{error}</p>}

        {open ? (
          rejecting ? (
            <div className="rounded-lg bg-[#faf8f6] p-3">
              <p className="text-xs font-semibold text-[#3a332f]">Why is this being rejected? The student will read it.</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {STATUS_REJECTION_REASONS.map((text) => <button key={text} type="button" onClick={() => setReason(text)} aria-pressed={reason === text} className={`rounded-full px-2.5 py-1 text-xs ${FOCUS} ${reason === text ? "bg-[#7d1f2a] text-white" : "bg-white text-[#3a332f] ring-1 ring-inset ring-[#d9d3cc]"}`}>{text}</button>)}
              </div>
              <label htmlFor="status-reject-reason" className="sr-only">Reason</label>
              <input id="status-reject-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={300} placeholder="Or write your own reason" className="mt-2 h-10 w-full rounded-md border border-[#d9d3cc] bg-white px-3 text-sm outline-none focus:border-[#7d1f2a]" />
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => void decide("REJECTED")} disabled={busy || reason.trim().length < 3} className={`inline-flex h-10 items-center rounded-md bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50 ${FOCUS}`}>{busy ? "Saving…" : "Reject request"}</button>
                <GhostButton onClick={() => { setRejecting(false); setReason(""); }} disabled={busy}>Cancel</GhostButton>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <PrimaryButton onClick={() => void decide("APPROVED")} disabled={busy}>{busy ? "Saving…" : `Approve: show as ${statusTargetLabel(target).toLowerCase()}`}</PrimaryButton>
              <GhostButton onClick={() => setRejecting(true)} disabled={busy}>Reject…</GhostButton>
            </div>
          )
        ) : detail.own && detail.state === "PENDING" ? (
          <p className="text-[13px] text-[#6b635d]">This is your own request, so another admin has to review it.</p>
        ) : (
          <div className="rounded-lg bg-[#faf8f6] p-3 text-[13px]">
            <p className="font-medium">{detail.state === "APPROVED" ? "Approved" : detail.state === "REJECTED" ? "Rejected" : "Withdrawn"}{detail.reviewedBy ? ` by ${detail.reviewedBy}` : ""}{detail.reviewedAt ? ` on ${when(detail.reviewedAt)}` : ""}</p>
            {detail.decisionReason && <p className="mt-1 text-[#3a332f]">{detail.decisionReason}</p>}
          </div>
        )}
      </div>
      {previewing && (
        <EvidencePreview
          title={EVIDENCE_LABEL[previewing.kind]}
          meta={`${kindOf(previewing.contentType)} · ${size(previewing.sizeBytes)}`}
          endpoint={`${base}/evidence/${encodeURIComponent(previewing.id)}`}
          isPdf={previewing.contentType === "application/pdf"}
          onClose={closePreview}
        />
      )}
    </Panel>
  );
}

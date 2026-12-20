"use client";

import { useEffect, useState } from "react";
import { REVOKE_REASON_MAX, REVOKE_REASON_MIN, checkRevokeReason } from "@/lib/admin/verification-revoke";
import { redirectToAdminSignIn } from "./api-client";

const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40";

/**
 * Lets an admin take back a verified Academic Mate's verification. A written reason is required because the mate reads it
 * and it is kept in the audit trail. The pop-up blurs the page and stays open, with the error, if the server refuses.
 */
export default function RevokeVerification({ academicMateId, onRevoked }: { academicMateId: string; onRevoked: (message: string) => void | Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, busy]);

  const checked = checkRevokeReason(reason);

  async function submit() {
    if (!checked.ok || busy) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/academic-mates/verification/${encodeURIComponent(academicMateId)}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ reason: checked.reason }),
      });
      if (response.status === 401) {
        redirectToAdminSignIn();
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
      if (!response.ok) {
        setError(body.error || "Unable to withdraw verification.");
        return;
      }
      setOpen(false);
      setReason("");
      await onRevoked(body.message || "Verification withdrawn.");
    } catch {
      setError("Something went wrong. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={() => { setError(null); setOpen(true); }} className={`inline-flex w-full items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold text-red-800 transition hover:bg-red-50 active:scale-[0.98] ${FOCUS}`}>
        Withdraw verification
      </button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-stone-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-labelledby="revoke-title" className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:max-w-md sm:rounded-2xl">
            <h2 id="revoke-title" className="text-lg font-semibold text-stone-900">Withdraw verification?</h2>
            <p className="mt-2 text-sm leading-6 text-stone-600">
              The Academic Mate stops appearing in search and can no longer be requested. Sessions already booked are not cancelled. They are told, read your reason, and can apply again.
            </p>
            <label htmlFor="revoke-reason" className="mt-4 block text-sm font-medium text-stone-800">Reason</label>
            <textarea
              id="revoke-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={REVOKE_REASON_MAX}
              rows={4}
              disabled={busy}
              placeholder="What happened, in words the Academic Mate can act on"
              className="mt-1.5 w-full resize-none rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm outline-none transition placeholder:text-stone-400 focus:border-[#7d1f2a] focus:ring-2 focus:ring-[#7d1f2a]/15 disabled:opacity-60"
            />
            <p className="mt-1 flex justify-between text-xs tabular-nums text-stone-500">
              <span>{reason.trim().length < REVOKE_REASON_MIN ? `At least ${REVOKE_REASON_MIN} characters` : " "}</span>
              <span>{reason.length} / {REVOKE_REASON_MAX}</span>
            </p>
            {error ? <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
            <div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button type="button" disabled={busy} onClick={() => setOpen(false)} className={`rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-700 transition hover:bg-stone-50 disabled:opacity-50 ${FOCUS}`}>Cancel</button>
              <button type="button" disabled={busy || !checked.ok} onClick={() => void submit()} className={`rounded-lg bg-red-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-900 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`}>
                {busy ? "Withdrawing…" : "Withdraw verification"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

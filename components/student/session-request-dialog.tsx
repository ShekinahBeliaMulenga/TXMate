"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { priceBasisText, priceText } from "@/lib/offering-price";
import { recurrencePreview } from "@/lib/recurrence-preview";
import SelectSheet from "./select-sheet";

type BookingSlot = {
  start: string;
  end: string;
  timezone: string;
  localDate: string;
  localStart: string;
  localEnd: string;
  seatsTaken?: number;
};

type OfferingFormat = "ONE_ON_ONE" | "GROUP" | "BOTH";
type SlotsResponse = { slots?: BookingSlot[]; sessionFormat?: OfferingFormat; seatsTotal?: number | null; error?: string };
type RequestResponse = {
  message?: string;
  error?: string;
  request?: { id: string; status: string };
};

type ArrangementType = "ONE_TIME" | "RECURRING";

export type SessionRequestOffering = {
  id: string;
  course: { code: string; name: string };
  title: string | null;
  rate: string;
  currency: string;
  rateType: string;
  sessionDurationMinutes: number;
  academicMateName: string;
};

type Props = {
  offering: SessionRequestOffering;
  onClose: () => void;
  onSubmitted: (request: { id: string; status: string }) => void;
};

function formatDate(value: string) {
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-ZM", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Adds calendar days to a YYYY-MM-DD date without any timezone shifting. */
function addDays(value: string, days: number) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function weekdayName(value: string) {
  const date = new Date(`${value}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-ZM", { weekday: "long", timeZone: "UTC" }).format(date);
}

/** Plain-language guide under the end date: what repeats, the dates that can be chosen, and how many sessions that gives. */
function RecurrenceGuide({ firstDate, start, timezone, everyWeeks, endsOn }: { firstDate: string | null; start: string; timezone: string; everyWeeks: number; endsOn: string }) {
  if (!firstDate) return <p className="mt-1 text-[11px] leading-4 text-[#6d6260]">Choose a first session above. The dates you can pick as the last day then appear here.</p>;
  const preview = recurrencePreview({ firstDate, everyWeeks, endsOn });
  const cadence = everyWeeks === 1 ? "every week" : `every ${everyWeeks} weeks`;
  return (
    <div role="status" className="mt-1.5 space-y-1 rounded-md bg-[#fbf8f6] px-2.5 py-2 text-[11px] leading-4 text-[#625954]">
      <p>Repeats {cadence} on {weekdayName(firstDate)}s at {start} ({timezone}), starting {formatDate(firstDate)}.</p>
      <p className={preview.outOfRange ? "font-medium text-amber-800" : ""}>
        Pick a last day between {formatDate(preview.earliest)} and {formatDate(preview.latest)}. That leaves room for at least two sessions and no more than a year.
      </p>
      {preview.sessions !== null && <p className="font-medium text-[#282321]">With this last day: {preview.sessions} sessions in total, the first one included. Either of you can end them sooner.</p>}
    </div>
  );
}

function formatMoney(value: string, currency: string, rateType?: string) {
  return priceText(value, currency, rateType);
}

export default function SessionRequestDialog({ offering, onClose, onSubmitted }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [slots, setSlots] = useState<BookingSlot[]>([]);
  const [offeringFormat, setOfferingFormat] = useState<OfferingFormat>("ONE_ON_ONE");
  const [seatsTotal, setSeatsTotal] = useState<number | null>(null);
  const [chosenFormat, setChosenFormat] = useState<"ONE_ON_ONE" | "GROUP">("ONE_ON_ONE");
  const [selectedStart, setSelectedStart] = useState("");
  const [message, setMessage] = useState("");
  const [arrangementType, setArrangementType] = useState<ArrangementType>("ONE_TIME");
  const [recurrenceEveryWeeks, setRecurrenceEveryWeeks] = useState("1");
  const [recurrenceEndsOn, setRecurrenceEndsOn] = useState("");
  const [loadingSlots, setLoadingSlots] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const loadSlots = useCallback(async (signal?: AbortSignal) => {
    setLoadingSlots(true);
    setError("");
    try {
      const response = await fetch(
        `/api/student/mate-requests/availability?offeringId=${encodeURIComponent(offering.id)}`,
        { method: "GET", cache: "no-store", headers: { Accept: "application/json" }, signal },
      );
      const body = (await response.json().catch(() => ({}))) as SlotsResponse;
      if (!response.ok) throw new Error(body.error || "Unable to load available times.");
      const nextSlots = Array.isArray(body.slots) ? body.slots : [];
      setSlots(nextSlots);
      if (body.sessionFormat === "ONE_ON_ONE" || body.sessionFormat === "GROUP" || body.sessionFormat === "BOTH") setOfferingFormat(body.sessionFormat);
      setSeatsTotal(typeof body.seatsTotal === "number" ? body.seatsTotal : null);
      setSelectedStart((current) => nextSlots.some((slot) => slot.start === current) ? current : "");
    } catch (cause) {
      if (cause instanceof Error && cause.name === "AbortError") return;
      setError(cause instanceof Error ? cause.message : "Unable to load available times.");
    } finally {
      if (!signal?.aborted) setLoadingSlots(false);
    }
  }, [offering.id]);

  useEffect(() => {
    const controller = new AbortController();
    void loadSlots(controller.signal); // eslint-disable-line react-hooks/set-state-in-effect
    return () => controller.abort();
  }, [loadSlots]);

  const selectedSlot = slots.find((slot) => slot.start === selectedStart) ?? null;
  const slotHasGroup = (selectedSlot?.seatsTaken ?? 0) > 0;
  const bookingFormat: "ONE_ON_ONE" | "GROUP" =
    offeringFormat === "GROUP" ? "GROUP"
    : offeringFormat === "ONE_ON_ONE" ? "ONE_ON_ONE"
    : slotHasGroup ? "GROUP" : chosenFormat;

  function seatText(slot: BookingSlot) {
    if (offeringFormat === "ONE_ON_ONE" || seatsTotal === null) return "";
    const taken = slot.seatsTaken ?? 0;
    if (taken >= seatsTotal) return " · Full";
    return ` · ${taken} of ${seatsTotal} seats taken`;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedStart || submitting || !slots.some((slot) => slot.start === selectedStart)) return;
    if (arrangementType === "RECURRING" && !recurrenceEndsOn) {
      setError("Choose the date your recurring sessions should end.");
      return;
    }
    if (message.trim().length > 1000) {
      setError("Your message must be 1,000 characters or fewer.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/student/mate-requests", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          offeringId: offering.id,
          message: message.trim() || null,
          requestedStart: selectedStart,
          arrangementType,
          sessionFormat: bookingFormat,
          recurrenceEveryWeeks: arrangementType === "RECURRING" ? Number(recurrenceEveryWeeks) : null,
          ...(arrangementType === "RECURRING" ? { recurrenceEndsOn } : {}),
        }),
      });
      const body = (await response.json().catch(() => ({}))) as RequestResponse;
      if (!response.ok) {
        if (response.status === 409) await loadSlots();
        throw new Error(body.error || "Unable to submit your request. Please try again.");
      }
      if (!body.request?.id || !body.request.status) {
        throw new Error("The request response was incomplete. Refresh your requests before trying again.");
      }
      onSubmitted({ id: body.request.id, status: body.request.status });
      setSuccess(body.message || "Your request and proposed first session have been sent.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to submit your request.");
    } finally {
      setSubmitting(false);
    }
  }


  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="session-request-title"
      onClose={onClose}
      onCancel={(event) => { if (submitting) event.preventDefault(); }}
      onClick={(event) => { if (event.target === event.currentTarget && !submitting) event.currentTarget.close(); }}
      className="fixed inset-0 m-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-[#e2d9d0] bg-white p-0 text-[#282321] shadow-2xl backdrop:bg-[#1f1715]/45 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[#eee7df] px-4 py-3">
        <div>
          <h2 id="session-request-title" className="text-base font-semibold tracking-tight">Request support and choose a first session</h2>
          <p className="mt-1 text-xs text-[#6d6260]">Sent to {offering.academicMateName}. If they accept, your first session is scheduled automatically.</p>
        </div>
        <button type="button" aria-label="Close request form" disabled={submitting} onClick={() => dialogRef.current?.close()} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#6d6260] hover:bg-[#f6f1ec] disabled:opacity-50">×</button>
      </div>

      <div className="space-y-4 px-4 py-4">
        <section aria-label="Selected offering" className="rounded-lg border border-[#efe8e1] bg-[#fbf8f6] px-3 py-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="min-w-0 truncate text-sm font-semibold text-[#282321]"><span className="mr-1.5 text-[11px] font-bold text-[#7d1f2a]">{offering.course.code}</span>{offering.course.name}</p>
            <p className="shrink-0 text-sm font-semibold text-[#282321]">{formatMoney(offering.rate, offering.currency, offering.rateType)}</p>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-[#6d6260]">{[offering.title, `${offering.sessionDurationMinutes} min session`, priceBasisText(offering.rateType, offering.rate)].filter(Boolean).join(" · ")}</p>
        </section>

        {!success ? (
          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
            <div>
              <label htmlFor="first-session-slot" className="block text-xs font-semibold text-[#282321]">Choose the first session time</label>
              <p id="first-session-help" className="mt-1 text-[11px] leading-4 text-[#6d6260]">Times are shown in the Academic Mate&apos;s availability timezone. Only available, non-conflicting slots are listed.</p>
              <SelectSheet
                id="first-session-slot"
                label="Choose the first session time"
                value={selectedStart}
                onChange={setSelectedStart}
                options={slots.map((slot) => ({ value: slot.start, label: `${formatDate(slot.localDate)} · ${slot.localStart}–${slot.localEnd} (${slot.timezone})${seatText(slot)}` }))}
                placeholder={loadingSlots ? "Loading available times…" : slots.length ? "Select a date and time" : "No available times"}
                disabled={loadingSlots || slots.length === 0 || submitting}
                describedBy="first-session-help"
                className="mt-2 min-h-10 w-full rounded-md border border-[#d8cec5] bg-white px-3 py-2 text-sm focus:border-[#7d1f2a] focus:outline-none"
              />
              {loadingSlots && <p role="status" className="mt-1.5 text-xs text-[#6d6260]">Checking the Academic Mate&apos;s current availability…</p>}
              {!loadingSlots && slots.length === 0 && !error && <p className="mt-1.5 text-xs text-amber-800">There are no available times in the next 30 days, so a request cannot be submitted yet.</p>}
              {selectedSlot && <p className="mt-1.5 text-[11px] text-[#6d6260]">Proposed first session: {formatDate(selectedSlot.localDate)}, {selectedSlot.localStart}–{selectedSlot.localEnd} · {selectedSlot.timezone}</p>}
            </div>

            <div className="space-y-3 rounded-lg border border-[#efe8e1] p-3">
              {offeringFormat === "BOTH" && (
                <div>
                  <label htmlFor="session-format" className="block text-xs font-semibold text-[#282321]">Session type</label>
                  <SelectSheet
                    id="session-format"
                    label="Session type"
                    value={bookingFormat}
                    onChange={(value) => setChosenFormat(value === "GROUP" ? "GROUP" : "ONE_ON_ONE")}
                    options={[{ value: "ONE_ON_ONE", label: "One-on-one", disabled: slotHasGroup }, { value: "GROUP", label: "Group session" }].filter((option) => !option.disabled)}
                    disabled={submitting || slotHasGroup}
                    className="mt-2 min-h-10 w-full rounded-md border border-[#d8cec5] bg-white px-3 py-2 text-sm focus:border-[#7d1f2a] focus:outline-none"
                  />
                  {slotHasGroup && <p className="mt-1 text-[11px] text-[#6d6260]">This time already has a group, so you can only join it.</p>}
                </div>
              )}
              {offeringFormat === "GROUP" && <p className="text-[11px] text-[#6d6260]">This is a group session. A recurring request holds a seat in every session until the last day.</p>}
              <div>
                <label htmlFor="arrangement-type" className="block text-xs font-semibold text-[#282321]">Tutoring arrangement</label>
                <SelectSheet
                  id="arrangement-type"
                  label="Tutoring arrangement"
                  value={arrangementType}
                  onChange={setArrangementType}
                  options={[{ value: "ONE_TIME", label: "One-time session" }, { value: "RECURRING", label: "Recurring sessions" }]}
                  disabled={submitting}
                  className="mt-2 min-h-10 w-full rounded-md border border-[#d8cec5] bg-white px-3 py-2 text-sm focus:border-[#7d1f2a] focus:outline-none"
                />
              </div>

              {arrangementType === "RECURRING" && (
                <>
                  <div>
                    <label htmlFor="recurrence-frequency" className="block text-xs font-semibold text-[#282321]">Repeat</label>
                    <SelectSheet
                      id="recurrence-frequency"
                      label="Repeat"
                      value={recurrenceEveryWeeks}
                      onChange={setRecurrenceEveryWeeks}
                      options={[{ value: "1", label: "Every week" }, { value: "2", label: "Every 2 weeks" }, { value: "3", label: "Every 3 weeks" }, { value: "4", label: "Every 4 weeks" }]}
                      disabled={submitting}
                      className="mt-2 min-h-10 w-full rounded-md border border-[#d8cec5] bg-white px-3 py-2 text-sm focus:border-[#7d1f2a] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="recurrence-ends-on" className="block text-xs font-semibold text-[#282321]">Last day of sessions</label>
                    <input
                      id="recurrence-ends-on"
                      type="date"
                      value={recurrenceEndsOn}
                      onChange={(event) => setRecurrenceEndsOn(event.target.value)}
                      min={selectedSlot ? addDays(selectedSlot.localDate, Number(recurrenceEveryWeeks) * 7) : undefined}
                      max={selectedSlot ? addDays(selectedSlot.localDate, 365) : undefined}
                      required
                      disabled={submitting}
                      className="mt-2 min-h-10 w-full rounded-md border border-[#d8cec5] bg-white px-3 py-2 text-base outline-none focus:border-[#7d1f2a] disabled:bg-[#faf8f6] sm:text-sm"
                    />
                    <RecurrenceGuide firstDate={selectedSlot?.localDate ?? null} start={selectedSlot?.localStart ?? ""} timezone={selectedSlot?.timezone ?? ""} everyWeeks={Number(recurrenceEveryWeeks)} endsOn={recurrenceEndsOn} />
                  </div>
                </>
              )}
            </div>

            <div>
              <label htmlFor="session-request-message" className="block text-xs font-semibold text-[#282321]">Message <span className="font-normal text-[#8a7f7a]">(optional)</span></label>
              <p id="session-request-message-help" className="mt-1 text-[11px] text-[#6d6260]">Describe the topics you need help with or include relevant details.</p>
              <textarea id="session-request-message" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={1000} rows={3} disabled={submitting} placeholder="Hello, I would like help understanding…" className="mt-2 w-full resize-y rounded-md border border-[#d8cec5] bg-white px-3 py-2 text-sm leading-5 outline-none focus:border-[#7d1f2a] disabled:bg-[#faf8f6]" />
              <p className="mt-1 text-right text-[10px] text-[#8a7f7a]">{message.length}/1000</p>
            </div>

            {error && <div role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-800">{error}</div>}

            <section aria-label="What happens next" className="rounded-md border border-[#efe8e1] bg-[#fbf8f6] px-3 py-2.5">
              <h3 className="text-xs font-semibold text-[#282321]">What happens next</h3>
              <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-[11px] leading-4 text-[#625954]">
                <li>Your request and proposed first session go to {offering.academicMateName}.</li>
                <li>They accept or decline. Follow the answer under My Requests; you are notified when it is accepted.</li>
                <li>{arrangementType === "RECURRING" ? "If accepted, the first session is scheduled and the later ones are added automatically as they come within 30 days. Find them under Sessions." : "If accepted, the session is scheduled automatically. Find it under Sessions."}</li>
              </ol>
            </section>

            <div className="flex flex-col-reverse gap-2 border-t border-[#eee7df] pt-3 sm:flex-row sm:justify-end">
              <button type="button" disabled={submitting} onClick={() => dialogRef.current?.close()} className="min-h-9 rounded-md border border-[#d8cec5] bg-white px-4 py-2 text-xs font-semibold text-[#4b423e] hover:bg-[#faf8f6] disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={submitting || loadingSlots || !selectedStart || slots.length === 0} className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md bg-[#7d1f2a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#681923] disabled:cursor-not-allowed disabled:opacity-50">
                {submitting && <span aria-hidden="true" className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
                {submitting ? "Sending request…" : "Send request"}
              </button>
            </div>
          </form>
        ) : (
          <div aria-live="polite" className="space-y-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
              <h3 className="text-sm font-semibold text-emerald-900">Request submitted</h3>
              <p className="mt-1 text-sm leading-5 text-emerald-800">{success}</p>
              <p className="mt-2 text-xs leading-5 text-emerald-800">The Academic Mate will review your request and proposed first-session time.</p>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-[#eee7df] pt-3 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => dialogRef.current?.close()} className="min-h-9 rounded-md border border-[#d8cec5] bg-white px-4 py-2 text-xs font-semibold text-[#4b423e] hover:bg-[#faf8f6]">Done</button>
              <a href="/student/dashboard" className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md bg-[#7d1f2a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#681923]">View dashboard</a>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { useBackClosesOverlay } from "@/lib/client/use-back-closes-overlay";
import { requestStatusLabel, requestableOfferings } from "@/lib/mate-request-options";
import { offeringPriceLabel } from "./format";
import { FOCUS, Icon } from "./profile-ui";
import type { Offering, RequestsByOffering } from "./types";

/**
 * "Request support" opens this: the courses the Academic Mate offers, so the student picks one and then
 * goes on to the usual booking dialog. Courses already accepted are left out; ones still waiting for an answer are shown but cannot be picked.
 * Uses the browser's own modal dialog, so focus stays inside it and Escape closes it.
 */
export default function CoursePickerDialog({ mateName, offerings, requestsByOffering, onPick, onClose }: {
  mateName: string;
  offerings: readonly Offering[];
  requestsByOffering: RequestsByOffering;
  onPick: (offering: Offering) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useBackClosesOverlay(() => dialogRef.current?.close()); // Back on a phone closes this and stays on the profile

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const open = new Set(requestableOfferings(offerings, requestsByOffering).map((offering) => offering.id));

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="course-picker-title"
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      className="fixed inset-0 m-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-[#e2d9d0] bg-white p-0 text-[#282321] shadow-2xl backdrop:bg-[#1f1715]/45 backdrop:backdrop-blur-sm"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[#eee7df] px-4 py-3">
        <div>
          <h2 id="course-picker-title" className="font-heading font-semibold text-lg leading-tight">Which course do you need help with?</h2>
          <p className="mt-1 text-xs text-[#6d6260]">Choose one of {mateName}&rsquo;s courses. You will pick a first session next.</p>
        </div>
        <button type="button" aria-label="Close" onClick={() => dialogRef.current?.close()} className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#6d6260] hover:bg-[#f4efea] ${FOCUS}`}>
          <Icon name="close" className="h-4 w-4" />
        </button>
      </div>

      <ul className="divide-y divide-[#efe8e1]">
        {offerings.filter((offering) => requestsByOffering[offering.id]?.status !== "ACCEPTED").map((offering) => {
          const available = open.has(offering.id);
          const request = requestsByOffering[offering.id];
          return (
            <li key={offering.id}>
              <button
                type="button"
                disabled={!available}
                onClick={() => { onPick(offering); dialogRef.current?.close(); }}
                className={`flex w-full items-center gap-3 px-4 py-3 text-left transition enabled:hover:bg-[#fbf3f1] disabled:cursor-not-allowed ${FOCUS}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-baseline gap-2">
                    <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-[#7d1f2a]">{offering.course.code}</span>
                    <span className={`text-sm font-semibold ${available ? "text-[#241f1c]" : "text-[#8a817a]"}`}>{offering.course.name}</span>
                  </span>
                  {offering.title ? <span className="mt-0.5 block text-xs text-[#6b625c]">{offering.title}</span> : null}
                  <span className="mt-1 block text-xs text-[#4e4742]">{offeringPriceLabel(offering)} · {offering.sessionDurationMinutes} min session</span>
                </span>
                {available ? (
                  <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-[#a99d95]" />
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                    <Icon name="check" className="h-3 w-3" />
                    {requestStatusLabel(request?.status ?? "REQUESTED")}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </dialog>
  );
}

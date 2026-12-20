"use client";

import { useState } from "react";
import { VENUE_MAX_LENGTH, checkVenue, isVenueUnset } from "@/lib/session-venue";
import type { SessionLifecycleItem } from "@/lib/session-lifecycle-types";
import { PrimaryButton, SecondaryButton } from "./session-ui";

export type VenuePayload =
  | { action: "SET"; location: string; alsoFuture: boolean }
  | { action: "SUGGEST"; location: string }
  | { action: "ACCEPT" }
  | { action: "DECLINE" };

/** The few session fields the venue control needs, so the chat can use it without a full lifecycle item. */
export type VenueSession = Pick<SessionLifecycleItem, "viewerRole" | "meetingLocation" | "suggestedLocation" | "otherParticipantName" | "arrangementType">;

/**
 * Where the session happens. The Academic Mate chooses the place; the student can suggest one,
 * which the mate accepts or declines. Rendered inside the "Where" row of the session details.
 */
export default function SessionVenue({ session, closed, busy, onSend, editing, onEditingChange, hideTrigger }: {
  session: VenueSession;
  closed: boolean;
  busy: boolean;
  /** Sends the change and refreshes the session. Resolves true when it was saved. */
  onSend: (payload: VenuePayload) => Promise<boolean>;
  /** Let the parent open and close the form (for example from a menu). Leave out to use the built-in link. */
  editing?: boolean;
  onEditingChange?: (editing: boolean) => void;
  /** Hide the built-in "Set venue / Suggest a place" link when the parent offers it elsewhere. */
  hideTrigger?: boolean;
}) {
  const isMate = session.viewerRole === "ACADEMIC_MATE";
  const unset = isVenueUnset(session.meetingLocation);
  const suggestion = session.suggestedLocation;
  const recurring = session.arrangementType === "RECURRING";

  const [innerEditing, setInnerEditing] = useState(false);
  const isEditing = editing ?? innerEditing;
  const setEditing = (next: boolean) => { if (editing === undefined) setInnerEditing(next); onEditingChange?.(next); };

  const current = unset
    ? <span className="text-[#81766f]">{hideTrigger ? "Place not set yet" : `Not set yet. ${isMate ? "Choose where you will meet." : "Your Academic Mate will choose, or suggest a place."}`}</span>
    : <span>{session.meetingLocation}</span>;

  return (
    <div>
      <p className={hideTrigger ? "truncate" : "break-words"}>{current}</p>

      {!closed && isMate && suggestion && !isEditing && (
        <div className="mt-1.5 flex items-center gap-1.5 rounded-lg bg-[#fdf6f3] py-1 pl-2.5 pr-1.5">
          <p className="min-w-0 flex-1 text-xs text-[#3a2b28]">{session.otherParticipantName} suggests <span className="font-semibold">{suggestion}</span></p>
          <PrimaryButton disabled={busy} className="min-h-7! px-2.5! text-[11px]!" onClick={() => void onSend({ action: "ACCEPT" })}>Accept</PrimaryButton>
          <SecondaryButton disabled={busy} className="min-h-7! px-2.5! text-[11px]!" onClick={() => void onSend({ action: "DECLINE" })}>Decline</SecondaryButton>
        </div>
      )}

      {!closed && !isMate && suggestion && !isEditing && (
        <p className="mt-1 text-xs text-[#81766f]">You suggested <span className="font-medium text-[#4b423e]">{suggestion}</span>. Waiting for your Academic Mate.</p>
      )}

      {!closed && !isEditing && !hideTrigger && (
        <button type="button" onClick={() => setEditing(true)} disabled={busy} className="mt-1.5 text-xs font-semibold text-[#7d1f2a] hover:underline disabled:opacity-60">
          {venueActionLabel(isMate, unset, Boolean(suggestion))}
        </button>
      )}

      {!closed && isEditing && (
        <VenueForm
          isMate={isMate}
          recurring={recurring}
          initial={isMate ? (unset ? suggestion ?? "" : session.meetingLocation) : suggestion ?? ""}
          busy={busy}
          onSend={onSend}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}

/** What the action to open the form is called, for the built-in link and for menus. */
export function venueActionLabel(isMate: boolean, unset: boolean, hasSuggestion: boolean): string {
  return isMate ? (unset ? "Set venue" : "Change venue") : hasSuggestion ? "Change suggestion" : "Suggest a place";
}

function VenueForm({ isMate, recurring, initial, busy, onSend, onClose }: {
  isMate: boolean;
  recurring: boolean;
  initial: string;
  busy: boolean;
  onSend: (payload: VenuePayload) => Promise<boolean>;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initial);
  const [alsoFuture, setAlsoFuture] = useState(recurring);
  const [problem, setProblem] = useState("");

  async function save() {
    const checked = checkVenue(value);
    if (!checked.ok) { setProblem(checked.message); return; }
    setProblem("");
    const saved = await onSend(isMate
      ? { action: "SET", location: checked.value, alsoFuture: recurring && alsoFuture }
      : { action: "SUGGEST", location: checked.value });
    if (saved) onClose();
  }

  return (
    <form className="mt-1.5 space-y-1.5" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <label className="block">
            <span className="sr-only">{isMate ? "Meeting place" : "Suggested meeting place"}</span>
            <input
              value={value}
              onChange={(event) => { setValue(event.target.value); setProblem(""); }}
              maxLength={VENUE_MAX_LENGTH}
              autoFocus
              placeholder="e.g. Library, Room 2"
              className="h-9 w-full rounded-md border border-[#d8cec5] bg-white px-2.5 text-base text-[#282321] outline-none placeholder:text-[#a39a94] focus:border-[#7d1f2a] focus:ring-2 focus:ring-[#7d1f2a]/10 sm:h-8 sm:text-xs"
            />
          </label>
          {isMate && recurring && (
            <label className="flex items-start gap-2 text-xs text-[#625954]">
              <input type="checkbox" checked={alsoFuture} onChange={(event) => setAlsoFuture(event.target.checked)} className="mt-0.5 h-3.5 w-3.5 accent-[#7d1f2a]" />
              Use this place for later weekly sessions too
            </label>
          )}
          {!isMate && <p className="text-xs text-[#81766f]">Your Academic Mate decides. They will accept it or choose another place.</p>}
          {problem && <p role="alert" className="text-xs text-red-700">{problem}</p>}
          <div className="flex gap-2">
            <PrimaryButton type="submit" disabled={busy} className="min-h-8! px-3! text-xs!">{isMate ? "Save venue" : "Send suggestion"}</PrimaryButton>
            <SecondaryButton disabled={busy} onClick={onClose} className="min-h-8! px-3! text-xs!">Cancel</SecondaryButton>
          </div>
    </form>
  );
}

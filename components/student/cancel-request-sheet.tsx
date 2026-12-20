"use client";

import ConfirmSheet from "@/components/student/confirm-sheet";

type Props = {
  courseCode: string;
  mateName: string;
  /** True when the Academic Mate has already accepted the request. */
  accepted: boolean;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
};

/** The one "cancel this request?" pop-up, used on the dashboard and on My requests. */
export default function CancelRequestSheet({ courseCode, mateName, accepted, busy, error, onConfirm, onClose }: Props) {
  const message =
    `Your request for ${courseCode} with ${mateName} will be cancelled and the Academic Mate will be told. It stays in your history as Cancelled.` +
    (accepted ? " It has already been accepted, so cancelling ends it before a session is booked." : "");
  return (
    <ConfirmSheet
      title="Cancel this request?"
      message={message}
      confirmLabel="Cancel request"
      busyLabel="Cancelling…"
      dismissLabel="Keep request"
      busy={busy}
      error={error}
      onConfirm={onConfirm}
      onClose={() => { if (!busy) onClose(); }}
    />
  );
}

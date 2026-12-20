import Link from "next/link";
import { allRequestedState, requestAction, requestableOfferings } from "@/lib/mate-request-options";
import { FOCUS, Icon } from "./profile-ui";
import type { Offering, RequestsByOffering, Viewer } from "./types";

type Props = {
  viewer: Viewer;
  offerings: readonly Offering[];
  requestsByOffering: RequestsByOffering;
  onRequest: (offering: Offering) => void;
  /** Several courses can be requested: open the course picker. */
  onChooseCourse: () => void;
  /** Compact variant used in the mobile bottom bar. */
  compact?: boolean;
};

const PRIMARY = `flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#7d1f2a] text-[13px] font-semibold text-white shadow-sm shadow-[#7d1f2a]/20 transition hover:bg-[#681923] ${FOCUS}`;
const DISABLED = "flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#e2d9d0] bg-[#f6f2ee] text-[13px] font-semibold text-[#7a6f6a]";

/** The profile's main action. Always one element, whatever the viewer is allowed to do. Same height in both variants. */
export default function RequestCta({ viewer, offerings, requestsByOffering, onRequest, onChooseCourse }: Props) {
  if (viewer.canRequest) {
    const requestable = requestableOfferings(offerings, requestsByOffering);
    switch (requestAction(offerings.length, requestable.length)) {
      case "none":
        return <button type="button" disabled className={DISABLED}>No courses available yet</button>;
      case "all-requested": {
        const state = allRequestedState(offerings.flatMap((offering) => { const request = requestsByOffering[offering.id]; return request ? [request] : []; }));
        return (
          <Link href={state.href} className={`${DISABLED} border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-100 ${FOCUS}`}>
            <Icon name="check" className="h-4 w-4" />
            {state.text}
            <span aria-hidden="true">&middot;</span>
            <span className="underline underline-offset-2">View</span>
          </Link>
        );
      }
      case "book-only-course":
        return (
          <button type="button" onClick={() => onRequest(requestable[0])} className={PRIMARY}>
            <Icon name="calendar" className="h-4 w-4" />
            Request support
          </button>
        );
      case "choose-course":
        return (
          <button type="button" onClick={onChooseCourse} className={PRIMARY}>
            <Icon name="calendar" className="h-4 w-4" />
            Request support
          </button>
        );
    }
  }

  if (viewer.isOwner) {
    return (
      <Link href="/student/academic-mate/profile" className={PRIMARY}>
        <Icon name="pencil" className="h-4 w-4" />
        Edit my profile
      </Link>
    );
  }

  return (
    <div className="rounded-xl bg-[#f6f2ee] p-3">
      <p className="text-xs leading-5 text-[#6d6260]">
        {viewer.signedIn
          ? "Requests are available to active TXMate students at the same university as this Academic Mate."
          : "Sign in with your TXMate student account at the same university to request academic support."}
      </p>
      {!viewer.signedIn ? (
        <Link href="/login" className={`mt-2.5 ${PRIMARY}`}>Sign in</Link>
      ) : null}
    </div>
  );
}
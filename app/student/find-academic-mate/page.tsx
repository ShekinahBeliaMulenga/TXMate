"use client";

import { AvatarStatusDot } from "@/components/ui/status-dot";
import { mateStatusTone } from "@/lib/status-dot";
import Sheet from "@/components/student/sheet";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import SessionRequestDialog from "@/components/student/session-request-dialog";
import { priceBasisText, priceText } from "@/lib/offering-price";
import { graduateLabel, graduateTitle } from "@/lib/graduate-rules";
import { VerificationBadge } from "@/components/ui/verification-badge";
import SelectSheet from "@/components/student/select-sheet";

type Course = { id: string; code: string; name: string };

type AcademicMateOffering = {
  offeringId: string;
  title: string | null;
  description: string | null;
  rate: string;
  currency: string;
  sessionDurationMinutes: number;
  rateType: "PER_SESSION" | "PER_HOUR" | "PER_WEEK" | "PER_MONTH" | "PER_COURSE" | "CUSTOM" | "FREE";
  rateDetails: string | null;
  course: Course;
  topics: Array<{ id: string; name: string; description: string | null }>;
  academicMate: {
    id: string;
    headline: string | null;
    bio: string | null;
    teachingExperience: string | null;
    yearsExperience: number | null;
    rating?: { average: number | null; count: number };
    verificationStatus: "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";
    user: { id: string; name: string; image: string | null };
    studentProfile: {
      status?: string;
      graduationYear?: number | null;
      programme: {
        department: { id: string; code: string; name: string } | null;
      } | null;
    } | null;
  };
  existingRequest: ExistingRequest | null;
};

type TutoringSessionSummary = {
  id: string;
  status: string;
  scheduledStart: string;
  scheduledEnd: string;
  meetingLocation: string;
};

type ExistingRequest = {
  id: string;
  status: string;
  arrangementType?: "ONE_TIME" | "RECURRING";
  arrangementStatus?: "PENDING" | "ACTIVE" | "PAUSED" | string;
  recurrenceEveryWeeks?: number | null;
  requestedStart?: string | null;
  requestedEnd?: string | null;
  tutoringSession?: TutoringSessionSummary | null;
};
type MatchingResponse = { academicMates: AcademicMateOffering[]; matchedCourses: Course[]; mode?: "suggestions" | "search"; truncated?: boolean; error?: string };

function profileHref(mateId: string) {
  return `/student/academic-mate/${encodeURIComponent(mateId)}`;
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "AM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatRateType(rateType: AcademicMateOffering["rateType"], rate?: string) {
  return priceBasisText(rateType, rate);
}

function formatRate(rate: string, currency: string, rateType?: AcademicMateOffering["rateType"]) {
  return priceText(rate, currency, rateType);
}

function formatDuration(minutes: number) {
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (remainingMinutes === 0) return `${hours} ${hours === 1 ? "hour" : "hours"}`;
  return `${hours} hr ${remainingMinutes} min`;
}

function previewText(offering: AcademicMateOffering) {
  const source =
    offering.description?.trim() ||
    offering.academicMate.bio?.trim() ||
    offering.academicMate.teachingExperience?.trim() ||
    "";
  return source.replace(/\s+/g, " ");
}

/* Card animations. Motion is switched off for people who prefer reduced motion. */
const CARD_STYLES = `
@keyframes mc-rise{from{opacity:0;transform:translateY(16px) scale(.985)}to{opacity:1;transform:none}}
@keyframes mc-tick{to{stroke-dashoffset:0}}
@keyframes mc-gshift{0%,100%{background-position:0% 50%}50%{background-position:100% 50%}}
@keyframes mc-shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
.mc-rise{animation:mc-rise .55s cubic-bezier(.2,.8,.2,1) backwards}
.mc-tick{stroke-dasharray:1;stroke-dashoffset:1;animation:mc-tick .6s ease .5s forwards}
.mc-ring{background:linear-gradient(120deg,#7d1f2a,#f5b324,#7d1f2a);background-size:100% 100%}
.mc-skel{background:linear-gradient(90deg,#f1ebe5 25%,#f8f4f0 50%,#f1ebe5 75%);background-size:200% 100%;animation:mc-shimmer 1.4s linear infinite}
.mc-noscroll{scrollbar-width:none;-ms-overflow-style:none}
.mc-noscroll::-webkit-scrollbar{display:none}
@media (prefers-reduced-motion:reduce){.mc-rise{animation:none}.mc-tick{animation:none;stroke-dashoffset:0}.mc-skel{animation:none}}
`;

type IconName = "clock" | "award" | "building" | "check" | "search" | "sliders" | "arrow";

function Icon({ name, className = "h-3.5 w-3.5" }: { name: IconName; className?: string }) {
  const props = {
    "aria-hidden": true as const,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
  };
  switch (name) {
    case "clock":
      return (<svg {...props}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>);
    case "award":
      return (<svg {...props}><circle cx="12" cy="9" r="5" /><path d="m8.5 13.5-1.5 7 5-3 5 3-1.5-7" /></svg>);
    case "building":
      return (<svg {...props}><path d="M4 21V5l8-2v18M12 9h8v12M3 21h18" /></svg>);
    case "check":
      return (<svg {...props} strokeWidth={2}><path d="m5 12 4 4L19 6" /></svg>);
    case "search":
      return (<svg {...props} strokeWidth={1.75}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>);
    case "sliders":
      return (<svg {...props}><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>);
    case "arrow":
      return (<svg {...props} strokeWidth={2}><path d="M5 12h14M13 6l6 6-6 6" /></svg>);
  }
}

function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={`h-4 w-4 animate-spin motion-reduce:animate-none ${className}`} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" className="opacity-25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function Avatar({ name, image, className = "h-10 w-10" }: { name: string; image: string | null; className?: string }) {
  if (image) {
    return <Image src={image} alt="" width={64} height={64} unoptimized className={`${className} shrink-0 rounded-full bg-[#f3ece7] object-cover`} />;
  }
  return (
    <div aria-hidden="true" className={`flex ${className} shrink-0 items-center justify-center rounded-full bg-[#f3ece7] text-xs font-semibold text-[#7d1f2a]`}>
      {getInitials(name)}
    </div>
  );
}

function SpecRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-[#efe8e1] py-1">
      <dt className="shrink-0 text-xs text-[#8a7f7a]">{label}</dt>
      <dd className="min-w-0 text-right text-xs leading-5 text-[#282321]">{children}</dd>
    </div>
  );
}

function ProseBlock({ title, text }: { title: string; text: string }) {
  return (
    <section className="border-b border-[#efe8e1] py-2">
      <h3 className="text-xs font-semibold text-[#8a7f7a]">{title}</h3>
      <p className="mt-0.5 whitespace-pre-line text-xs leading-5 text-[#4b423e]">{text}</p>
    </section>
  );
}

function SkeletonCard() {
  return (
    <div aria-hidden="true" className="rounded-xl border border-[#e4dbd3] bg-white p-3.5">
      <div className="flex items-start gap-3">
        <div className="mc-skel h-12 w-12 rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="mc-skel h-4 w-1/3 rounded" />
          <div className="mc-skel h-3 w-1/2 rounded" />
          <div className="mc-skel h-3 w-2/3 rounded" />
          <div className="mc-skel h-9 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}

type RequestTone = "success" | "pending" | "info" | "neutral" | "danger";

const TONE_TEXT: Record<RequestTone, string> = {
  success: "text-emerald-700",
  pending: "text-amber-700",
  info: "text-sky-700",
  neutral: "text-[#6d6260]",
  danger: "text-red-700",
};

const TONE_PILL: Record<RequestTone, string> = {
  success: "border-emerald-200 bg-emerald-50 text-emerald-700",
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  info: "border-sky-200 bg-sky-50 text-sky-700",
  neutral: "border-[#e4dbd3] bg-[#faf8f6] text-[#6d6260]",
  danger: "border-red-200 bg-red-50 text-red-700",
};

type RequestState = {
  label: string;
  tone: RequestTone;
  session: TutoringSessionSummary | null;
  /** Row label for the session time: "Starts", "Next session", "Last session" ... */
  sessionLabel: string;
};

/**
 * One place that turns a request (plus its current session) into the status the student sees.
 * Both the card badge and the details dialog use it, so they cannot disagree.
 */
function getRequestState(request: ExistingRequest | null | undefined): RequestState | null {
  if (!request) return null;
  const session =
    request.tutoringSession && request.tutoringSession.status !== "CANCELLED"
      ? request.tutoringSession
      : null;
  const recurring = request.arrangementType === "RECURRING";

  if (request.status === "REQUESTED") {
    return { label: "Waiting for response", tone: "pending", session: null, sessionLabel: "" };
  }
  if (request.status !== "ACCEPTED") return null;

  if (!session) {
    return { label: "Accepted, awaiting booking", tone: "info", session: null, sessionLabel: "" };
  }

  if (request.arrangementStatus === "PAUSED") {
    return { label: "Paused", tone: "pending", session, sessionLabel: recurring ? "Last session" : "Session" };
  }

  switch (session.status) {
    case "SCHEDULED": {
      const ended = new Date(session.scheduledEnd).getTime() < Date.now();
      return ended
        ? { label: "Awaiting confirmation", tone: "pending", session, sessionLabel: "Session" }
        : { label: "Scheduled", tone: "success", session, sessionLabel: recurring ? "Next session" : "Starts" };
    }
    case "IN_PROGRESS":
      return { label: "In progress", tone: "success", session, sessionLabel: "Current session" };
    case "COMPLETED":
      return { label: "Completed", tone: "neutral", session, sessionLabel: recurring ? "Last session" : "Session" };
    case "NO_SHOW":
      return { label: "No show", tone: "danger", session, sessionLabel: "Session" };
    case "DISPUTED":
      return { label: "Disputed", tone: "danger", session, sessionLabel: "Session" };
    default:
      return {
        label: session.status.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()),
        tone: "neutral",
        session,
        sessionLabel: "Session",
      };
  }
}

function formatLusaka(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return date.toLocaleString("en-ZM", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lusaka" });
}

function RequestStatusSection({ request }: { request: ExistingRequest | null | undefined }) {
  const state = getRequestState(request);
  if (!request || !state) return null;

  const recurring = request.arrangementType === "RECURRING";
  const every = request.recurrenceEveryWeeks;
  const arrangement = recurring
    ? every && every > 1
      ? `Recurring, every ${every} weeks`
      : "Recurring, weekly"
    : "One-time";
  const proposed = request.status === "REQUESTED" && request.requestedStart ? request : null;

  return (
    <section className="border-b border-[#efe8e1] py-3">
      <div className="flex items-center gap-2">
        <Icon name="clock" className="h-4 w-4 text-[#7d1f2a]" />
        <h3 className="text-sm font-semibold text-[#282321]">
          {state.session ? "Your session" : "Your request"}
        </h3>
      </div>

      <dl className="mt-1.5">
        <SpecRow label="Status">
          <span className={`font-semibold ${TONE_TEXT[state.tone]}`}>{state.label}</span>
        </SpecRow>
        {request.arrangementType && <SpecRow label="Arrangement">{arrangement}</SpecRow>}

        {proposed && (
          <>
            <SpecRow label="Proposed start">{formatLusaka(proposed.requestedStart as string)}</SpecRow>
            {proposed.requestedEnd && <SpecRow label="Proposed end">{formatLusaka(proposed.requestedEnd)}</SpecRow>}
          </>
        )}

        {state.session && (
          <>
            <SpecRow label={state.sessionLabel}>{formatLusaka(state.session.scheduledStart)}</SpecRow>
            <SpecRow label="Ends">{formatLusaka(state.session.scheduledEnd)}</SpecRow>
            <SpecRow label="Location">{state.session.meetingLocation || "Not specified"}</SpecRow>
          </>
        )}
      </dl>
    </section>
  );
}

/**
 * The whole card is clickable (stretched link on the name). Anything interactive inside the card
 * (Details / Cancel / Request) sits on `relative z-10` so it keeps working on its own.
 */
function OfferingRow({
    offering,
    index,
    requestSent,
    canCancel,
    cancelling,
    cancelError,
    onOpenDetails,
    onOpenRequest,
    onCancelRequest,
  }: {
    offering: AcademicMateOffering;
    index: number;
    requestSent: boolean;
    canCancel: boolean;
    cancelling: boolean;
    cancelError: string | null;
    onOpenDetails: (offering: AcademicMateOffering) => void;
    onOpenRequest: (offering: AcademicMateOffering) => void;
    onCancelRequest: (offering: AcademicMateOffering) => void;
  }) {
    const mate = offering.academicMate;
    const years = mate.yearsExperience;
    const preview = previewText(offering);
    const showYears = years !== null && years > 0;
    const requestState = getRequestState(offering.existingRequest);
    const topics = offering.topics.slice(0, 3);
    const extraTopics = offering.topics.length - topics.length;
  
    return (
      <article
        className="mc-rise relative overflow-hidden rounded-xl border border-[#e4dbd3] bg-white p-3 shadow-[0_1px_2px_rgba(40,35,33,0.05),0_10px_24px_-14px_rgba(125,31,42,0.25)]"
        style={{ animationDelay: `${Math.min(index, 8) * 70}ms` }}
      >
        <div className="flex items-start gap-2.5">
          <span className="mc-ring relative mt-0.5 shrink-0 rounded-full p-[2px] shadow-sm">
            <Avatar name={mate.user.name} image={mate.user.image} className="h-12 w-12 ring-2 ring-white" />
            <AvatarStatusDot tone={mateStatusTone("ACTIVE", mate.studentProfile?.status)} compact />
          </span>
  
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <h2 className="min-w-0 break-words font-display text-base font-normal leading-tight text-[#282321] sm:text-[17px]">
                    <Link
                      href={profileHref(mate.id)}
                      aria-label={`View ${mate.user.name}'s profile, ${offering.course.code}`}
                      className="rounded-sm after:absolute after:inset-0 after:z-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-[#7d1f2a]/50"
                    >
                      {mate.user.name}
                    </Link>
                  </h2>
                  <span className="inline-flex items-center gap-x-2 whitespace-nowrap">
                  {mate.rating && mate.rating.count > 0 && mate.rating.average !== null && (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#514844]" title={`${mate.rating.average} out of 5 from ${mate.rating.count} ${mate.rating.count === 1 ? "review" : "reviews"}`}>
                      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-amber-400 text-amber-500" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="M12 3.2l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-2.9-5.3 2.9 1.1-6L3.4 9.5l6-.8L12 3.2Z" /></svg>
                      {mate.rating.average.toFixed(1)}<span className="font-normal text-[#8a7f7a]">({mate.rating.count})</span>
                    </span>
                  )}
                  {graduateLabel(mate.studentProfile?.status) && (
                    <span title={graduateTitle(mate.studentProfile?.status, mate.studentProfile?.graduationYear) ?? undefined} className="whitespace-nowrap rounded-full bg-[#fbf3e3] px-1.5 py-px text-[10px] font-semibold text-[#8a6410] ring-1 ring-inset ring-[#ecd9a8]">{graduateLabel(mate.studentProfile?.status)}</span>
                  )}
                  {mate.verificationStatus === "VERIFIED" && <VerificationBadge status="VERIFIED" size="sm" studentStatus={mate.studentProfile?.status} />}
                  </span>
                </div>
                {mate.studentProfile?.programme?.department && (
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#6d6260]">
                    <Icon name="building" className="h-3 w-3 shrink-0 text-[#9a8f89]" />
                    <span>{mate.studentProfile.programme.department.name}</span>
                  </p>
                )}
              </div>
  
              <div className="shrink-0 text-right">
                <p className="whitespace-nowrap text-sm font-bold tabular-nums tracking-tight text-[#7d1f2a]">{formatRate(offering.rate, offering.currency, offering.rateType)}</p>
                {formatRateType(offering.rateType, offering.rate) && <p className="mt-0.5 whitespace-nowrap text-[10px] text-[#8a7f7a]">{formatRateType(offering.rateType, offering.rate)}</p>}
              </div>
            </div>
  
            <p className="mt-1.5 text-xs leading-4 text-[#282321]">
              <span className="rounded bg-[#f3ece7] px-1.5 py-0.5 font-semibold text-[#7d1f2a]">{offering.course.code}</span>
              <span className="text-[#6d6260]"> · {offering.course.name}</span>
            </p>
  
            {offering.title && <p className="mt-0.5 text-pretty break-words text-xs font-medium leading-4 text-[#4b423e]">{offering.title}</p>}
  
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] leading-4 text-[#6d6260]">
              <span className="inline-flex items-center gap-1">
                <Icon name="clock" className="h-3 w-3 text-[#9a8f89]" />
                {formatDuration(offering.sessionDurationMinutes)} session
              </span>
              {showYears && (
                <span className="inline-flex items-center gap-1">
                  <Icon name="award" className="h-3 w-3 text-[#9a8f89]" />
                  {years} {years === 1 ? "yr" : "yrs"} exp
                </span>
              )}
            </div>
  
            {preview && <p className="mt-1 line-clamp-1 text-xs leading-4 text-[#5c534f]">{preview}</p>}
  
            {topics.length > 0 && (
              <ul className="mt-1.5 flex flex-wrap gap-1" aria-label="Topics covered">
                {topics.map((topic) => (
                  <li key={topic.id} className="rounded-full border border-[#eadfd9] bg-[#fbf8f6] px-2 py-0.5 text-[10px] font-medium text-[#6d6260]">
                    {topic.name}
                  </li>
                ))}
                {extraTopics > 0 && <li className="px-1 py-0.5 text-[10px] font-medium text-[#8a7f7a]">+{extraTopics} more</li>}
              </ul>
            )}
  
            {offering.rateType === "CUSTOM" && offering.rateDetails && (
              <p className="mt-0.5 truncate text-[11px] leading-4 text-[#6d6260]" title={offering.rateDetails}>
                <span className="text-[#8a7f7a]">Pricing · </span>
                {offering.rateDetails}
              </p>
            )}

            {/* Compact Footer Actions */}
            {requestState?.session ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#f1ebe5] pt-2">
                <span className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${TONE_PILL[requestState.tone]}`}>
                  {requestState.tone === "success" && <Icon name="check" className="h-3.5 w-3.5" />}
                  {requestState.label}
                </span>

                <button
                  type="button"
                  onClick={() => onOpenDetails(offering)}
                  aria-haspopup="dialog"
                  className="relative z-10 inline-flex min-h-8 items-center justify-center rounded-lg bg-[#7d1f2a] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40"
                >
                  View session details
                </button>
              </div>
            ) : (
              <>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-[#f1ebe5] pt-2">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenDetails(offering)}
                      aria-haspopup="dialog"
                      aria-label={`Quick details for ${mate.user.name}, ${offering.course.code}`}
                      className="relative z-10 inline-flex min-h-7 items-center text-xs font-semibold text-[#7d1f2a] underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40"
                    >
                      Quick details
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {requestSent && canCancel && (
                      <button
                        type="button"
                        disabled={cancelling}
                        onClick={() => onCancelRequest(offering)}
                        aria-label={`Cancel your request to ${mate.user.name} for ${offering.course.code}`}
                        className="relative z-10 inline-flex min-h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#d8cec5] bg-white px-3 py-1.5 text-xs font-semibold text-[#7d1f2a] transition hover:border-[#c9a9ad] hover:bg-[#f8f2f0] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {cancelling && <Spinner className="h-3 w-3" />}
                        {cancelling ? "Cancelling..." : "Cancel"}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={requestSent}
                      onClick={() => onOpenRequest(offering)}
                      aria-label={
                        requestSent
                          ? `Request sent to ${mate.user.name}`
                          : `Request academic support from ${mate.user.name}`
                      }
                      className={`relative z-10 inline-flex min-h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 disabled:cursor-not-allowed ${
                        requestSent
                          ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "bg-gradient-to-r from-[#7d1f2a] to-[#a52a3a] text-white shadow-sm shadow-[#7d1f2a]/25 hover:shadow-md active:scale-95 motion-reduce:active:scale-100"
                      }`}
                    >
                      {requestSent ? (
                        <>
                          <Icon name="check" className="h-3.5 w-3.5" />
                          {offering.existingRequest?.status === "ACCEPTED" ? "Accepted" : "Sent"}
                        </>
                      ) : (
                        "Request"
                      )}
                    </button>
                  </div>
                </div>

                {cancelError && (
                  <p
                    role="alert"
                    className="relative z-10 mt-1 text-right text-[11px] leading-4 text-red-700"
                  >
                    {cancelError}
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </article>
    );
  }

export default function FindAcademicMatePage() {
  const [data, setData] = useState<MatchingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadedQuery, setLoadedQuery] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  // The top search bar links here with ?q=, so start from it.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    // Reads the URL once on mount, which only the browser can do.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q) setSearch(q.slice(0, 100));
  }, []);
  const [selectedCourseId, setSelectedCourseId] = useState("ALL");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [durationFilter, setDurationFilter] = useState("ALL");
  const [showFilters, setShowFilters] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [selectedOffering, setSelectedOffering] = useState<AcademicMateOffering | null>(null);
  const [detailsOffering, setDetailsOffering] = useState<AcademicMateOffering | null>(null);
  const [requestedOfferingIds, setRequestedOfferingIds] = useState<Set<string>>(new Set());
  const [requestsByOffering, setRequestsByOffering] = useState<Record<string, ExistingRequest>>({});
  const [cancellingOfferingId, setCancellingOfferingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<{ offeringId: string; message: string } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<AcademicMateOffering | null>(null);

  const detailsDialogRef = useRef<HTMLDialogElement>(null);
  const cancelDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadAcademicMates() {
      try {
        setLoading(true);
        setError(null);

        const query = search.trim();
        const url = query
          ? `/api/student/academic-mates?q=${encodeURIComponent(query)}`
          : "/api/student/academic-mates";

        const response = await fetch(url, {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
          signal: controller.signal,
        });

        const body = (await response.json().catch(() => null)) as MatchingResponse | null;
        if (!response.ok || !body) throw new Error(body?.error || "Unable to load Academic Mates. Please try again.");

        const offerings = Array.isArray(body.academicMates) ? body.academicMates : [];

        setRequestedOfferingIds(
          new Set(
            offerings
              .filter((offering) => offering.existingRequest !== null)
              .map((offering) => offering.offeringId),
          ),
        );
        setRequestsByOffering(
          Object.fromEntries(
            offerings.flatMap((offering) =>
              offering.existingRequest ? [[offering.offeringId, offering.existingRequest] as const] : [],
            ),
          ),
        );
        const matchedCourses = Array.isArray(body.matchedCourses) ? body.matchedCourses : [];
        setCancelError(null);
        setLoadedQuery(query);
        // A course chip that is no longer in the new results must not keep filtering silently.
        setSelectedCourseId((current) =>
          current === "ALL" || matchedCourses.some((course) => course.id === current) ? current : "ALL",
        );
        setData({ academicMates: offerings, matchedCourses, truncated: body.truncated === true });
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Unable to load Academic Mates. Please try again.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    const debounce = window.setTimeout(() => {
      void loadAcademicMates();
    }, search.trim() ? 300 : 0);

    return () => {
      window.clearTimeout(debounce);
      controller.abort();
    };
  }, [retryCount, search]);

  useEffect(() => {
    const dialog = detailsDialogRef.current;
    if (!dialog) return;
    if (detailsOffering && !dialog.open) dialog.showModal();
    else if (!detailsOffering && dialog.open) dialog.close();
  }, [detailsOffering]);

  useEffect(() => {
    const dialog = cancelDialogRef.current;
    if (!dialog) return;
    if (cancelTarget && !dialog.open) dialog.showModal();
    else if (!cancelTarget && dialog.open) dialog.close();
  }, [cancelTarget]);

  const filteredOfferings = useMemo(() => {
    if (!data) return [];

    // Once the server has answered for this exact query, trust its results.
    // The local text filter only gives instant feedback while the new request is still pending.
    const query = loadedQuery === search.trim() ? "" : search.trim().toLowerCase();
    const minimum = minPrice.trim() === "" ? null : Number(minPrice);
    const maximum = maxPrice.trim() === "" ? null : Number(maxPrice);

    return data.academicMates.filter((offering) => {
      const matchesCourse = selectedCourseId === "ALL" || offering.course.id === selectedCourseId;

      const searchableText = [
        offering.course.code,
        offering.course.name,
        offering.title,
        offering.description,
        offering.academicMate.user.name,
        offering.academicMate.headline,
        offering.academicMate.studentProfile?.programme?.department?.name,
        offering.academicMate.studentProfile?.programme?.department?.code,
        offering.academicMate.bio,
        offering.academicMate.teachingExperience,
        ...offering.topics.map((topic) => topic.name),
        ...offering.topics.map((topic) => topic.description),
      ].filter(Boolean).join(" ").toLowerCase();

      const matchesQuery = !query || searchableText.includes(query);

      const price = Number(offering.rate);
      const matchesMinPrice = minimum === null || (Number.isFinite(price) && price >= minimum);
      const matchesMaxPrice = maximum === null || (Number.isFinite(price) && price <= maximum);

      const duration = offering.sessionDurationMinutes;
      const matchesDuration =
        durationFilter === "ALL" ||
        (durationFilter === "UP_TO_30" && duration <= 30) ||
        (durationFilter === "31_TO_60" && duration >= 31 && duration <= 60) ||
        (durationFilter === "61_TO_90" && duration >= 61 && duration <= 90) ||
        (durationFilter === "OVER_90" && duration > 90);

      return matchesCourse && matchesQuery && matchesMinPrice && matchesMaxPrice && matchesDuration;
    });
  }, [data, search, loadedQuery, selectedCourseId, minPrice, maxPrice, durationFilter]);

  // Skeletons only for the first load, or when nothing is left to show while loading.
  const showSkeleton = loading && (data === null || filteredOfferings.length === 0);

  const activeFilterCount =
    (selectedCourseId !== "ALL" ? 1 : 0) + (minPrice !== "" ? 1 : 0) + (maxPrice !== "" ? 1 : 0) + (durationFilter !== "ALL" ? 1 : 0);
  const hasAnyFilter = activeFilterCount > 0 || search.trim() !== "";

  function clearFilters() {
    setSearch("");
    setSelectedCourseId("ALL");
    setMinPrice("");
    setMaxPrice("");
    setDurationFilter("ALL");
  }

  function openRequestDialog(offering: AcademicMateOffering) {
    if (requestedOfferingIds.has(offering.offeringId)) return;
    setSelectedOffering(offering);
  }

  function openDetailsDialog(offering: AcademicMateOffering) {
    setDetailsOffering(offering);
  }

  function handleDetailsDialogClose() {
    setDetailsOffering(null);
  }

  function requestFromDetails() {
    if (!detailsOffering || requestedOfferingIds.has(detailsOffering.offeringId)) return;
    const offering = detailsOffering;
    setDetailsOffering(null);
    openRequestDialog(offering);
  }

  async function handleCancelRequest(offering: AcademicMateOffering) {
    const request = requestsByOffering[offering.offeringId];
    if (!request || cancellingOfferingId) return;

    setCancellingOfferingId(offering.offeringId);
    setCancelError(null);

    try {
      const response = await fetch(`/api/student/mate-requests/${encodeURIComponent(request.id)}`, {
        method: "PATCH",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CANCELLED" }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error || "Unable to cancel this request.");

      // The request no longer exists as a pending one, so the card goes back to "Request".
      setRequestedOfferingIds((previous) => {
        const updated = new Set(previous);
        updated.delete(offering.offeringId);
        return updated;
      });
      setRequestsByOffering((previous) => {
        const updated = { ...previous };
        delete updated[offering.offeringId];
        return updated;
      });
    } catch (err) {
      setCancelError({
        offeringId: offering.offeringId,
        message: err instanceof Error ? err.message : "Unable to cancel this request.",
      });
    } finally {
      setCancellingOfferingId(null);
    }
  }

  const detailsRequestSent = detailsOffering ? requestedOfferingIds.has(detailsOffering.offeringId) : false;
  // Read the live request, not the copy captured when the dialog opened, so the dialog
  // matches the cards after a request is sent or cancelled.
  const detailsRequest = detailsOffering ? requestsByOffering[detailsOffering.offeringId] ?? null : null;
  const detailsHasSession = Boolean(getRequestState(detailsRequest)?.session);

  const fieldClass =
    "h-9 w-full rounded-lg border border-[#d8cec5] bg-white px-3 text-base text-[#282321] shadow-sm outline-none transition placeholder:text-[#a39a94] focus:border-[#7d1f2a] focus:ring-2 focus:ring-[#7d1f2a]/10 sm:h-8 sm:text-[13px]";

  /** Price and session length, shared by the desktop sidebar and the phone sheet. */
  const filterFields = (id: string) => (
    <div className="mt-3 space-y-3">
      <fieldset className="min-w-0">
        <legend className="text-[11px] font-semibold text-[#6d6260]">Price</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          <div>
            <label htmlFor={`${id}-min-price`} className="sr-only">Minimum price</label>
            <input id={`${id}-min-price`} type="number" min="0" step="any" inputMode="decimal" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} placeholder="Min" className={fieldClass} />
          </div>
          <div>
            <label htmlFor={`${id}-max-price`} className="sr-only">Maximum price</label>
            <input id={`${id}-max-price`} type="number" min="0" step="any" inputMode="decimal" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="Max" className={fieldClass} />
          </div>
        </div>
      </fieldset>
      <div>
        <label htmlFor={`${id}-duration`} className="text-[11px] font-semibold text-[#6d6260]">Session length</label>
        <SelectSheet id={`${id}-duration`} label="Session length" value={durationFilter} onChange={setDurationFilter} options={[{ value: "ALL", label: "Any length" }, { value: "UP_TO_30", label: "30 minutes or less" }, { value: "31_TO_60", label: "31 to 60 minutes" }, { value: "61_TO_90", label: "61 to 90 minutes" }, { value: "OVER_90", label: "Over 90 minutes" }]} className={`${fieldClass} mt-1.5`} />
      </div>
    </div>
  );

  return (
    <main className="min-h-[calc(100dvh-4rem)] bg-[#f9f8f6] px-3 py-4 sm:px-5 lg:px-6">
      <style>{CARD_STYLES}</style>
      {showFilters && (
        <Sheet
          label="Filters"
          onClose={() => setShowFilters(false)}
          footer={
            <div className="flex gap-2">
              <button type="button" onClick={clearFilters} disabled={!hasAnyFilter} className="h-10 rounded-lg border border-[#ded4cd] px-4 text-sm font-semibold text-[#584c45] transition hover:bg-[#f4f0ec] disabled:opacity-40">Clear</button>
              <button type="button" onClick={() => setShowFilters(false)} className="h-10 flex-1 rounded-lg bg-[#7d1f2a] px-4 text-sm font-semibold text-white transition hover:bg-[#681923]">Show {filteredOfferings.length} {filteredOfferings.length === 1 ? "offering" : "offerings"}</button>
            </div>
          }
        >
          <div className="px-4 pb-5 pt-4">
            <h2 className="text-base font-semibold text-[#282321]">Filters</h2>
            {filterFields("sheet")}
          </div>
        </Sheet>
      )}

      <div className="mx-auto max-w-6xl">
        <header className="mb-3">
          <h1 className="text-2xl font-bold tracking-tight text-[#282321] sm:text-3xl">Find an Academic Mate</h1>
          <p className="mt-0.5 hidden max-w-2xl text-xs leading-4 text-[#6d6260] sm:block">
            Compare course offerings, experience and rates. Tap a card to see the full profile.
          </p>
        </header>

        {/* ---------- search ---------- */}
        <section className="mb-3" aria-label="Search Academic Mates">
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="mate-search" className="sr-only">Search Academic Mates</label>
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8a7f7a]"><Icon name="search" className="h-3.5 w-3.5" /></span>
              <input
                id="mate-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, course or topic"
                className={`${fieldClass} rounded-lg pl-9 pr-3 sm:h-9`}
              />
            </div>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-haspopup="dialog"
              className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold shadow-sm transition lg:hidden ${
                showFilters || activeFilterCount > 0 ? "border-[#7d1f2a]/40 bg-[#f8f2f0] text-[#7d1f2a]" : "border-[#d8cec5] bg-white text-[#4b423e]"
              }`}
            >
              <Icon name="sliders" className="h-3.5 w-3.5" />
              <span className="hidden min-[400px]:inline">Filters</span>
              {activeFilterCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#7d1f2a] px-1 text-[10px] font-bold text-white">{activeFilterCount}</span>
              )}
            </button>
          </div>

          {/* Course chips: scroll sideways on mobile */}
          {(data?.matchedCourses.length ?? 0) > 0 && (
            <div className="mc-noscroll -mx-3 mt-2 flex gap-1.5 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by course">
              {[{ id: "ALL", code: "All courses", name: "" }, ...(data?.matchedCourses ?? [])].map((course) => {
                const active = selectedCourseId === course.id;
                return (
                  <button
                    key={course.id}
                    type="button"
                    aria-pressed={active}
                    title={course.name || undefined}
                    onClick={() => setSelectedCourseId(course.id)}
                    className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                      active ? "border-[#7d1f2a] bg-[#7d1f2a] text-white shadow-sm" : "border-[#e4dbd3] bg-white text-[#4b423e] hover:border-[#d8c2c5] hover:bg-[#fbf8f6]"
                    }`}
                  >
                    {course.code}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <div className="lg:grid lg:grid-cols-[210px_minmax(0,1fr)] lg:items-start lg:gap-5">
          {/* ---------- filters (sidebar on desktop, drawer-style panel on mobile) ---------- */}
          <aside id="filter-panel" aria-label="Price and duration filters" className="hidden rounded-lg border border-[#e4dbd3] bg-white p-3 lg:sticky lg:top-3 lg:block">
            <h2 className="text-[13px] font-semibold text-[#282321]">Filters</h2>
            {filterFields("side")}
            {hasAnyFilter && (
              <button type="button" onClick={clearFilters} className="mt-3 w-full rounded-lg border border-[#e4dbd3] py-1 text-[11px] font-semibold text-[#7d1f2a] transition hover:bg-[#f8f2f0]">
                Clear all filters
              </button>
            )}
          </aside>

          {/* ---------- results ---------- */}
          <section aria-label="Academic Mate results" className="min-w-0">
            {!showSkeleton && !error && (
              <div className="mb-2 flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-[13px] font-semibold text-[#282321]">
                    {search.trim() ? `Search results for “${search.trim()}”` : "Suggested"}
                  </h2>
                  <p className="mt-0.5 text-[11px] leading-4 text-[#6d6260]">
                    {search.trim()
                      ? "Results can include courses outside your current enrolment."
                      : "Based on courses you are enrolled in or repeating. Search to discover others."}
                  </p>
                </div>
                <p className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#7d1f2a] shadow-sm ring-1 ring-[#eadfd9]" aria-live="polite">
                  {filteredOfferings.length} {filteredOfferings.length === 1 ? "offering" : "offerings"}
                </p>
              </div>
            )}

            {!showSkeleton && !error && data?.truncated && (
              <p className="mb-2 rounded-lg bg-[#fbf8f6] px-3 py-1 text-[11px] leading-4 text-[#6d6260]">
                Showing the first 100 results. Search for something more specific to narrow them down.
              </p>
            )}

            {showSkeleton && (
              <div role="status" className="space-y-3">
                <span className="sr-only">Loading Academic Mates...</span>
                <SkeletonCard /><SkeletonCard /><SkeletonCard />
              </div>
            )}

            {!loading && error && (
              <div role="alert" className="rounded-xl border border-[#e4dbd3] bg-white px-4 py-5 text-center shadow-sm">
                <h2 className="text-sm font-semibold text-[#282321]">Unable to load results</h2>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-4 text-[#6d6260]">{error}</p>
                <button type="button" onClick={() => setRetryCount((count) => count + 1)} className="mt-3 rounded-lg bg-[#7d1f2a] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#681923]">Try again</button>
              </div>
            )}

            {!loading && !error && filteredOfferings.length === 0 && (
              <div className="rounded-xl border border-[#e4dbd3] bg-white px-4 py-5 text-center shadow-sm">
                <span className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#f4eceb] text-[#7d1f2a]"><Icon name="search" className="h-4 w-4" /></span>
                <h2 className="mt-2 text-sm font-semibold text-[#282321]">{data && data.academicMates.length > 0 ? "No matching results" : "No Academic Mate matches yet"}</h2>
                <p className="mx-auto mt-1 max-w-sm text-xs leading-4 text-[#6d6260]">
                  {data && data.academicMates.length > 0 ? "Try a different search term, or loosen your filters." : "There are currently no verified Academic Mate offerings matching your courses. Check back later, or search for another course."}
                </p>
                {hasAnyFilter && (
                  <button type="button" onClick={clearFilters} className="mt-2 text-xs font-semibold text-[#7d1f2a] hover:underline">Clear filters</button>
                )}
              </div>
            )}

            {!showSkeleton && !error && filteredOfferings.length > 0 && (
              <div aria-busy={loading} className={`space-y-3 transition-opacity ${loading ? "opacity-60" : ""}`}>
                {filteredOfferings.map((offering, index) => (
                  <OfferingRow
                    key={offering.offeringId}
                    offering={{ ...offering, existingRequest: requestsByOffering[offering.offeringId] ?? null }}
                    index={index}
                    requestSent={requestsByOffering[offering.offeringId]?.status === "REQUESTED" || requestsByOffering[offering.offeringId]?.status === "ACCEPTED"
                    }
                    canCancel={
                      requestsByOffering[offering.offeringId]?.status === "REQUESTED" ||
                      (requestsByOffering[offering.offeringId]?.status === "ACCEPTED" &&
                        !requestsByOffering[offering.offeringId]?.tutoringSession)
                    }
                    cancelling={cancellingOfferingId === offering.offeringId}
                    cancelError={cancelError?.offeringId === offering.offeringId ? cancelError.message : null}
                    onOpenDetails={openDetailsDialog}
                    onOpenRequest={openRequestDialog}
                    onCancelRequest={setCancelTarget}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* ---------- details dialog ---------- */}
      <dialog
        ref={detailsDialogRef}
        aria-labelledby="details-dialog-title"
        onClose={handleDetailsDialogClose}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
        className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-xl border border-[#e4dbd3] bg-white p-0 text-[#282321] shadow-xl backdrop:bg-[#1f1715]/45 backdrop:backdrop-blur-sm"
      >
        {detailsOffering && (
          <>
            <div className="flex items-start justify-between gap-3 border-b border-[#efe8e1] px-4 py-3 sm:px-5">
              <div className="flex min-w-0 items-start gap-3">
                <span className="relative block shrink-0">
                  <Avatar name={detailsOffering.academicMate.user.name} image={detailsOffering.academicMate.user.image} className="h-12 w-12" />
                  <AvatarStatusDot tone={mateStatusTone("ACTIVE", detailsOffering.academicMate.studentProfile?.status)} compact />
                </span>
                <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                <h2 id="details-dialog-title" className="font-display text-[22px] font-normal leading-tight text-[#282321]">
                    {detailsOffering.academicMate.user.name}
                </h2>
                {detailsOffering.academicMate.verificationStatus === "VERIFIED" && <VerificationBadge status="VERIFIED" size="md" studentStatus={detailsOffering.academicMate.studentProfile?.status} />}
                {graduateLabel(detailsOffering.academicMate.studentProfile?.status) && (
                  <span title={graduateTitle(detailsOffering.academicMate.studentProfile?.status, detailsOffering.academicMate.studentProfile?.graduationYear) ?? undefined} className="rounded-full bg-[#fbf3e3] px-2 py-px text-[11px] font-semibold text-[#8a6410] ring-1 ring-inset ring-[#ecd9a8]">{graduateLabel(detailsOffering.academicMate.studentProfile?.status)}</span>
                )}
                </div>
                  {detailsOffering.academicMate.headline && <p className="mt-0.5 text-xs leading-5 text-[#7d1f2a]">{detailsOffering.academicMate.headline}</p>}
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6d6260]">
                    
                    {detailsOffering.academicMate.yearsExperience !== null && detailsOffering.academicMate.yearsExperience > 0 && (
                      <>
                        <span aria-hidden="true" className="h-3 w-px bg-[#e4dbd3]" />
                        <span>{detailsOffering.academicMate.yearsExperience} {detailsOffering.academicMate.yearsExperience === 1 ? "year" : "years"} of experience</span>
                      </>
                    )}
                  </p>
                </div>
              </div>
              <button type="button" aria-label="Close details" onClick={() => detailsDialogRef.current?.close()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#6d6260] transition hover:bg-[#f6f1ec] hover:text-[#282321]">
                <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" /></svg>
              </button>
            </div>

            <div className="px-4 sm:px-5">
              <dl className="border-b border-[#efe8e1]">
                <SpecRow label="Course">
                  <span className="text-sm">{detailsOffering.course.code}</span>
                  <span className="text-[#6d6260]"> · {detailsOffering.course.name}</span>
                </SpecRow>
                {detailsOffering.academicMate.studentProfile?.programme?.department && (
                  <SpecRow label="Department">{detailsOffering.academicMate.studentProfile.programme.department.name}</SpecRow>
                )}
                {detailsOffering.title && <SpecRow label="Offering">{detailsOffering.title}</SpecRow>}
                <SpecRow label="Session">{formatDuration(detailsOffering.sessionDurationMinutes)}</SpecRow>
                <SpecRow label="Rate">
                  <span className="font-semibold tabular-nums">{formatRate(detailsOffering.rate, detailsOffering.currency, detailsOffering.rateType)}</span>
                  <span className="text-[#6d6260]"> {formatRateType(detailsOffering.rateType, detailsOffering.rate)}</span>
                </SpecRow>
                {detailsOffering.rateType === "CUSTOM" && detailsOffering.rateDetails && (
                  <SpecRow label="Pricing">{detailsOffering.rateDetails}</SpecRow>
                )}
              </dl>

              <RequestStatusSection request={detailsRequest} />

              {detailsOffering.description && <ProseBlock title="Offering details" text={detailsOffering.description} />}
              {detailsOffering.academicMate.bio && <ProseBlock title="About" text={detailsOffering.academicMate.bio} />}
              {detailsOffering.academicMate.teachingExperience && <ProseBlock title="Teaching experience" text={detailsOffering.academicMate.teachingExperience} />}
            </div>

            <div className="flex flex-col-reverse gap-1.5 border-t border-[#efe8e1] px-4 py-3 sm:flex-row sm:items-center sm:px-5">
              <Link href={profileHref(detailsOffering.academicMate.id)} className="inline-flex min-h-9 items-center justify-center gap-1.5 text-xs font-semibold text-[#7d1f2a] hover:underline sm:mr-auto">
                View full profile
              </Link>
              <button type="button" onClick={() => detailsDialogRef.current?.close()} className="min-h-9 rounded-lg border border-[#d8cec5] bg-white px-4 py-2 text-sm font-semibold text-[#4b423e] transition hover:bg-[#faf8f6]">Close</button>
             
              {!detailsHasSession && (
                <button
                  type="button"
                  disabled={detailsRequestSent}
                  onClick={requestFromDetails}
                  className={`inline-flex min-h-9 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed ${
                    detailsRequestSent
                      ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "bg-[#7d1f2a] text-white hover:bg-[#681923]"
                  }`}
                >
                  {detailsRequestSent ? (
                    <>
                      <Icon name="check" className="h-3 w-3" />
                      {detailsRequest?.status === "ACCEPTED" ? "Accepted" : "Request sent"}
                    </>
                  ) : (
                    "Request academic support"
                  )}
                </button>
              )}

            </div>
          </>
        )}
      </dialog>

      {selectedOffering && (
        <SessionRequestDialog
          offering={{
            id: selectedOffering.offeringId,
            course: selectedOffering.course,
            title: selectedOffering.title,
            rate: selectedOffering.rate,
            currency: selectedOffering.currency,
            rateType: selectedOffering.rateType,
            sessionDurationMinutes: selectedOffering.sessionDurationMinutes,
            academicMateName: selectedOffering.academicMate.user.name,
          }}
          onClose={() => setSelectedOffering(null)}
          onSubmitted={(request) => {
            const submittedOfferingId = selectedOffering.offeringId;
            setRequestedOfferingIds((previous) => new Set(previous).add(submittedOfferingId));
            setRequestsByOffering((previous) => ({ ...previous, [submittedOfferingId]: request }));
            setCancelError(null);
          }}
        />
      )}

      {/* ---------- cancel confirmation dialog ---------- */}
      <dialog
        ref={cancelDialogRef}
        aria-labelledby="cancel-dialog-title"
        onClose={() => setCancelTarget(null)}
        onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-[#e2d9d0] bg-white p-0 text-[#282321] shadow-2xl backdrop:bg-[#1f1715]/45 backdrop:backdrop-blur-sm"
      >
        {cancelTarget && (
          <div className="px-4 py-3">
            <h2 id="cancel-dialog-title" className="text-base font-semibold tracking-tight text-[#282321]">Cancel this request?</h2>
            <p className="mt-1 text-xs leading-5 text-[#6d6260]">
              {requestsByOffering[cancelTarget.offeringId]?.status === "ACCEPTED"
                ? "This request was accepted. If you cancel it, you can no longer book a session from it."
                : `Your request to ${cancelTarget.academicMate.user.name} for ${cancelTarget.course.code} will be withdrawn.`}
            </p>
            <div className="mt-3 flex flex-col-reverse gap-1.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => cancelDialogRef.current?.close()}
                className="min-h-8 rounded-md border border-[#d8cec5] bg-white px-3 py-1.5 text-xs font-semibold text-[#4b423e] transition hover:bg-[#faf8f6]"
              >
                Keep request
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = cancelTarget;
                  cancelDialogRef.current?.close();
                  void handleCancelRequest(target);
                }}
                className="min-h-8 rounded-md bg-[#7d1f2a] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#681923]"
              >
                Cancel request
              </button>
            </div>
          </div>
        )}
      </dialog>
    </main>
  );
}
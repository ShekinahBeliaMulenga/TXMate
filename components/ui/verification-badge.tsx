"use client";

import { useId } from "react";
import { showsGraduateCap, verificationBadgeLabel, type VerificationBadgeStatus } from "@/lib/verification-badge-label";

export type { VerificationBadgeStatus };

// Each status has its own colour ramp (light, mid, deep) and a matching rim.
const TONES: Record<VerificationBadgeStatus, { light: string; mid: string; deep: string; rim: string }> = {
  VERIFIED: { light: "#fbe7a1", mid: "#e0a82e", deep: "#b97a12", rim: "#9a6209" },
  PENDING: { light: "#fde6c4", mid: "#e9a24f", deep: "#c47a1c", rim: "#a5640f" },
  REJECTED: { light: "#f6c7c7", mid: "#d65a5a", deep: "#b02f35", rim: "#8d2227" },
  UNVERIFIED: { light: "#e6e1dd", mid: "#b9b0aa", deep: "#8f857f", rim: "#756b65" },
};

const SIZES = { sm: "h-4 w-4", md: "h-5 w-5", lg: "h-6 w-6" } as const;

/** A softly scalloped seal: a circle whose edge gently rises and falls twelve times. */
const SEAL_PATH = (() => {
  const points: string[] = [];
  const steps = 96;
  for (let i = 0; i < steps; i += 1) {
    const angle = (i / steps) * Math.PI * 2;
    const radius = 10.4 + 0.75 * Math.cos(angle * 12);
    points.push(`${(12 + radius * Math.sin(angle)).toFixed(2)} ${(12 - radius * Math.cos(angle)).toFixed(2)}`);
  }
  return `M${points.join("L")}Z`;
})();

/** The mortarboard shown inside the seal of a verified graduate or graduand: board, cap and a hanging tassel. */
function GraduateCap() {
  const layer = (
    <>
      <path d="M12 6.4 19.4 9.6 12 12.8 4.6 9.6Z" strokeWidth=".9" strokeLinejoin="round" />
      <path d="M7.9 11.9v2.6c0 1 1.8 2 4.1 2s4.1-1 4.1-2v-2.6" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19.4 9.7v3.5" fill="none" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="19.4" cy="14.2" r=".95" stroke="none" />
    </>
  );
  return (
    <g transform="translate(12 12) scale(.86) translate(-12 -12.4)">
      <g fill="rgba(70,35,0,.4)" stroke="rgba(70,35,0,.4)" transform="translate(0 .55)">{layer}</g>
      <g fill="#fff" stroke="#fff">{layer}</g>
    </g>
  );
}

/** The mark drawn inside the seal for each status. */
function Glyph({ status }: { status: VerificationBadgeStatus }) {
  const common = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
  const shapes = {
    VERIFIED: <path d="m7.6 12.4 3 3 5.9-6.5" {...common} />,
    PENDING: <path d="M12 7.6V12l3 1.9" {...common} />,
    REJECTED: <path d="m8.9 8.9 6.2 6.2m0-6.2-6.2 6.2" {...common} />,
    UNVERIFIED: <path d="M12 7.4v5.2m0 3v.1" {...common} />,
  } as const;
  return (
    <>
      <g stroke="rgba(70,35,0,.35)" strokeWidth="2.4" transform="translate(0 .55)">{shapes[status]}</g>
      <g stroke="#fff" strokeWidth="2.2">{shapes[status]}</g>
    </>
  );
}

/**
 * Icon-only verification mark for profiles. Verified is a gold seal with a check;
 * the other states use the same seal in their own colour so they read as one family.
 * A verified Academic Mate who has graduated, or finished and is awaiting graduation, gets the same gold seal
 * with a mortarboard instead of the check.
 * The words live in the accessible name and the hover title, not on screen.
 */
export function VerificationBadge({ status, size = "md", studentStatus, className = "" }: { status: VerificationBadgeStatus; size?: keyof typeof SIZES; studentStatus?: string | null; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const tone = TONES[status];
  const graduate = showsGraduateCap(status, studentStatus);
  const label = verificationBadgeLabel(status, studentStatus);
  return (
    <span role="img" aria-label={label} title={label} className={`inline-flex shrink-0 ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className={`${SIZES[size]} drop-shadow-[0_1px_1px_rgba(90,50,0,.25)]`}>
        <defs>
          <linearGradient id={`vb-${id}`} x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={tone.light} />
            <stop offset=".5" stopColor={tone.mid} />
            <stop offset="1" stopColor={tone.deep} />
          </linearGradient>
        </defs>
        <path d={SEAL_PATH} fill={`url(#vb-${id})`} stroke={tone.rim} strokeWidth=".6" strokeLinejoin="round" />
        <circle cx="12" cy="12" r="8" fill="none" stroke="#fff" strokeOpacity=".38" strokeWidth=".7" />
        {graduate ? <GraduateCap /> : <Glyph status={status} />}
      </svg>
    </span>
  );
}

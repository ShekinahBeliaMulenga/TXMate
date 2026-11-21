"use client";

import { Svg } from "./form-ui";
import type { ExperienceRow, QualificationRow } from "./types";

export type Check = { id: string; step: number; label: string; hint: string; done: boolean };

/** What makes a profile convincing to students. Each item is worth the same. */
export function buildChecks(p: { headline: string; bio: string; teachingExperience: string; yearsExperience: string; experiences: ExperienceRow[]; qualifications: QualificationRow[] }): Check[] {
  return [
    { id: "headline", step: 0, label: "A clear headline", hint: "Around 50–75 characters", done: p.headline.trim().length >= 40 },
    { id: "bio", step: 0, label: "A bio in your own words", hint: "At least 100 characters", done: p.bio.trim().length >= 100 },
    { id: "teaching", step: 1, label: "Teaching experience", hint: "Tutoring or mentoring you've done", done: p.teachingExperience.trim().length >= 20 },
    { id: "years", step: 1, label: "Years of experience", hint: "A number, even if it's 1", done: p.yearsExperience.trim() !== "" },
    { id: "roles", step: 1, label: "A role or position", hint: "Peer tutor, TA, class rep", done: p.experiences.some((e) => e.title.trim() !== "") },
    { id: "quals", step: 2, label: "A qualification", hint: "A degree, certificate or strong grade", done: p.qualifications.some((q) => q.name.trim() !== "") },
  ];
}

function strengthWord(score: number, total: number) {
  return score === total ? "Strong profile" : score >= total - 1 ? "Almost there" : score >= 3 ? "Looking good" : "Getting started";
}

export function StrengthBar({ score, total }: { score: number; total: number }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs"><span className="font-semibold text-[#4e4742]">Profile strength</span><span className="text-[#756b65]">{strengthWord(score, total)} · {score}/{total}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[#eadfd9]" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={score} aria-label="Profile strength">
        <div className={`h-full rounded-full transition-[width,background-color] duration-500 ${score === total ? "bg-emerald-500" : "bg-[#7d1f2a]"}`} style={{ width: `${(score / total) * 100}%` }} />
      </div>
    </div>
  );
}

/** A ring that fills as the profile gets stronger. */
function StrengthRing({ score, total }: { score: number; total: number }) {
  const pct = Math.round((score / total) * 100);
  return (
    <div className="flex items-center gap-3" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={score} aria-label="Profile strength">
      <div className="relative h-12 w-12 shrink-0">
        <svg viewBox="0 0 36 36" className="h-12 w-12 -rotate-90" aria-hidden="true">
          <circle cx="18" cy="18" r="15.5" fill="none" stroke="#eadfd9" strokeWidth="3.5" />
          <circle cx="18" cy="18" r="15.5" fill="none" stroke={score === total ? "#10b981" : "#7d1f2a"} strokeWidth="3.5" strokeLinecap="round" pathLength={100} strokeDasharray={`${pct} 100`} className="transition-[stroke-dasharray] duration-700" />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-[11px] font-bold tabular-nums text-[#241f1c]">{pct}%</span>
      </div>
      <div><p className="text-sm font-semibold text-[#241f1c]">Profile strength</p><p className="text-xs text-[#756b65]">{strengthWord(score, total)} · {score} of {total}</p></div>
    </div>
  );
}

/** Live preview of the public profile with a checklist of what is still missing. */
export function ProfilePreview({ headline, bio, years, visibility, qualifications, roles, checks, score, onJump }: { headline: string; bio: string; years: string; visibility: string; qualifications: string[]; roles: string[]; checks: Check[]; score: number; onJump: (step: number) => void }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#e6ddd5] bg-white shadow-sm">
      <div className="bg-[#7d1f2a] px-4 py-4 text-white">
        <p className="text-[11px] font-medium text-white/70">How students see you</p>
        <h3 className={`mt-1.5 break-words text-base font-semibold leading-5 ${headline ? "text-white" : "text-white/50"}`}>{headline || "Your headline appears here"}</h3>
        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-medium">
          {years !== "" && years !== "0" && <span className="tx-pop rounded-full bg-white/15 px-2 py-0.5">{years} {years === "1" ? "year" : "years"}</span>}
          <span className="rounded-full bg-white/15 px-2 py-0.5">{visibility}</span>
        </div>
      </div>
      <div className="px-4 py-3.5">
        <p className={`line-clamp-4 break-words text-xs leading-5 ${bio ? "text-[#4e4742]" : "text-[#b0a59d]"}`}>{bio || "Your bio will show here as you write it."}</p>
        {(qualifications.length > 0 || roles.length > 0) && (
          <ul className="mt-2.5 space-y-0.5 text-xs text-[#625954]">
            {qualifications.slice(0, 2).map((q, i) => <li key={`q${i}`} className="truncate">• {q}</li>)}
            {roles.slice(0, 2).map((r, i) => <li key={`r${i}`} className="truncate">• {r}</li>)}
          </ul>
        )}
      </div>
      <div className="border-t border-[#eee6df] bg-[#faf8f6] px-4 py-4">
        <StrengthRing score={score} total={checks.length} />
        <ul className="mt-3 space-y-0.5">
          {checks.map((c) => (
            <li key={c.id}>
              {c.done ? (
                <div className="flex items-center gap-2 px-1.5 py-1 text-xs text-[#8a7d74]">
                  <span aria-hidden="true" className="tx-pop flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white"><Svg className="h-2.5 w-2.5" d="M5 13l4 4L19 7" /></span>
                  <span>{c.label}</span>
                </div>
              ) : (
                <button type="button" onClick={() => onJump(c.step)} className="group flex w-full items-start gap-2 rounded-md px-1.5 py-1 text-left transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">
                  <span aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full border border-[#cdbfb5] transition group-hover:border-[#7d1f2a]" />
                  <span className="min-w-0"><span className="block text-xs font-medium text-[#302a26]">{c.label}</span><span className="block text-[11px] text-[#8a7d74]">{c.hint}</span></span>
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

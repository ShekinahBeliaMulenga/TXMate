"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { AvatarStatusDot } from "@/components/ui/status-dot";
import type { StatusTone } from "@/lib/status-dot";
import { FOCUS } from "@/components/student/academic-mate-profile/profile-ui";

export type HeroStat = { label: string; value: string };
export type HeroFact = { icon: IconName; text: string };

type Props = {
  name: string;
  image: string | null;
  tone: StatusTone;
  /** Short line under the name on phones: programme, year and university. */
  meta: string;
  /** The recorded status, for example "Active". Empty when the status is shown only as the coloured dot. */
  statusLabel: string;
  /** Wording for hovering over the dot, when it carries the status on its own. */
  statusHint?: string;
  /** Optional extra mark beside the name, such as "Graduate". */
  badge?: ReactNode;
  facts: readonly HeroFact[];
  stats: readonly HeroStat[];
  /** Links or buttons for the owner. Left out on a profile someone else is viewing. */
  action?: ReactNode;
  /** Shows the back button in the banner. */
  onBack?: () => void;
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Photo, or the person's initials when there is no photo or it fails to load. */
function Portrait({ name, image, className, initialsClass }: { name: string; image: string | null; className: string; initialsClass: string }) {
  const [failed, setFailed] = useState(false);
  return image && !failed ? (
    <Image src={image} alt={name} width={144} height={144} unoptimized onError={() => setFailed(true)} className={`${className} bg-white object-cover`} />
  ) : (
    <div aria-hidden="true" className={`${className} flex select-none items-center justify-center bg-[#f2e9e4] text-[#7d1f2a] ${initialsClass}`}>{initials(name)}</div>
  );
}

function Banner({ className, onBack, backClass }: { className: string; onBack?: () => void; backClass: string }) {
  return (
    <div aria-hidden={onBack ? undefined : true} className={`relative overflow-hidden bg-gradient-to-br from-[#8f2433] via-[#7d1f2a] to-[#3f0e15] ${className}`}>
      <svg aria-hidden="true" viewBox="0 0 1200 192" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path d="M0 120C170 62 330 168 520 112S880 56 1200 118V192H0Z" fill="#fff" fillOpacity="0.06" />
        <path d="M0 150C200 104 360 188 560 146S900 100 1200 142V192H0Z" fill="#fff" fillOpacity="0.05" />
      </svg>
      <div aria-hidden="true" className="absolute -right-20 -top-28 h-80 w-80 rounded-full bg-[radial-gradient(closest-side,rgba(224,168,46,0.30),transparent)]" />
      {onBack ? (
        <button type="button" onClick={onBack} aria-label="Go back" title="Go back" className={`absolute flex items-center justify-center rounded-full bg-black/15 text-white backdrop-blur-sm transition hover:bg-black/25 focus-visible:ring-offset-0 ${FOCUS} ${backClass}`}>
          <Icon name="arrowLeft" className="h-[18px] w-[18px]" />
        </button>
      ) : null}
    </div>
  );
}

/**
 * The header of a student's profile: a compact card on phones and tablets, a full masthead on wide screens.
 * Both the student's own profile and the profile an Academic Mate opens use it, so the two always look alike.
 */
export default function StudentProfileHero({ name, image, tone, meta, statusLabel, statusHint, badge, facts, stats, action, onBack }: Props) {
  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-[#e2d9d0] bg-white shadow-sm lg:hidden">
        <Banner className="h-24 sm:h-28" onBack={onBack} backClass="left-3 top-3 h-8 w-8" />
        <div className="px-4 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div className="relative -mt-10 shrink-0 sm:-mt-12">
              <Portrait name={name} image={image} className="h-20 w-20 rounded-full ring-4 ring-white sm:h-24 sm:w-24" initialsClass="text-2xl font-semibold sm:text-3xl" />
              <AvatarStatusDot tone={tone} label={statusHint} />
            </div>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#f6e7e9] px-2.5 py-1 text-[11px] font-semibold text-[#7d1f2a]">
              <Icon name="academic" className="h-3.5 w-3.5" />
              Student
            </span>
          </div>
          <h1 className="mt-2 break-words font-heading font-semibold text-[19px] leading-tight text-[#282321]">{name}</h1>
          {statusLabel || badge ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#4e4742]">
              {statusLabel ? <span>{statusLabel}</span> : null}
              {badge}
            </div>
          ) : null}
          <p className="mt-1.5 text-xs text-[#6d6260]">{meta}</p>
          <dl className="mt-3 grid grid-cols-3 divide-x divide-[#eee6df] border-y border-[#eee6df] py-1.5 text-center">
            {stats.map((stat) => (
              <div key={stat.label} className="min-w-0 px-1 py-1">
                <dd className="truncate text-base font-semibold leading-none text-[#282321]">{stat.value}</dd>
                <dt className="mt-1 text-[11px] text-[#6d6260]">{stat.label}</dt>
              </div>
            ))}
          </dl>
          {action ? <div className="mt-3 flex flex-wrap gap-2">{action}</div> : null}
        </div>
      </section>

      <section className="hidden overflow-hidden rounded-3xl border border-[#e2d9d0] bg-white shadow-[0_1px_2px_rgba(40,20,10,.04),0_18px_40px_-24px_rgba(80,20,30,.28)] lg:block">
        <Banner className="h-44 xl:h-48" onBack={onBack} backClass="left-5 top-5 h-9 w-9" />
        <div className="px-10 pb-8">
          <div className="flex items-start gap-8">
            <div className="relative -mt-[4.5rem] shrink-0">
              <Portrait name={name} image={image} className="h-36 w-36 rounded-full shadow-md ring-[6px] ring-white" initialsClass="font-display text-5xl" />
              <AvatarStatusDot tone={tone} label={statusHint} />
            </div>
            <div className="min-w-0 flex-1 pt-5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h1 className="break-words font-heading font-semibold text-[32px] leading-[1.1] tracking-[-0.01em] text-[#282321]">{name}</h1>
                {badge}
              </div>
              {statusLabel ? <p className="mt-2 text-sm text-[#6d6260]">{statusLabel}</p> : null}
              {facts.length > 0 ? (
                <ul className="mt-2.5 flex flex-wrap gap-x-6 gap-y-1.5 text-[13px] text-[#4e4742]">
                  {facts.map((fact) => (
                    <li key={`${fact.icon}-${fact.text}`} className="inline-flex items-center gap-1.5">
                      <Icon name={fact.icon} className="h-4 w-4 shrink-0 text-[#7d1f2a]" />
                      <span>{fact.text}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            {action ? <div className="flex shrink-0 flex-col items-stretch gap-2 pt-5">{action}</div> : null}
          </div>
          <dl className="mt-7 grid grid-cols-3 divide-x divide-[#eee6df] border-t border-[#eee6df] pt-6">
            {stats.map((stat, index) => (
              <div key={stat.label} className={`min-w-0 ${index === 0 ? "pr-6" : "px-6"}`}>
                <dd className="truncate font-heading font-semibold text-[32px] leading-none text-[#7d1f2a]">{stat.value}</dd>
                <dt className="mt-1.5 text-xs font-medium text-[#6d6260]">{stat.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}

/** One label and value with a small icon. Must sit inside a <dl>. */
export function Fact({ icon, label, children }: { icon: IconName; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
      <Icon name={icon} className="mt-0.5 h-4 w-4 shrink-0 text-[#7d1f2a]" />
      <div className="min-w-0">
        <dt className="text-[11px] text-[#6d6260]">{label}</dt>
        <dd className="mt-0.5 break-words text-[13px] text-[#282321]">{children}</dd>
      </div>
    </div>
  );
}

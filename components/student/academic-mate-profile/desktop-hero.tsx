"use client";

import Image from "next/image";
import type { ReactNode } from "react";
import { VerificationBadge } from "@/components/ui/verification-badge";
import { graduateLabel, graduateTitle } from "@/lib/graduate-rules";
import { AvatarStatusDot } from "@/components/ui/status-dot";
import { mateStatusTone } from "@/lib/status-dot";
import { initials, reviewsLabel } from "./format";
import { FOCUS, Icon, type IconName } from "./profile-ui";
import type { AcademicMateStatus, VerificationStatus } from "./types";

export type HeroStat = { label: string; value: string };
export type HeroFact = { icon: IconName; text: string };

type Props = {
  name: string;
  image: string | null;
  mateStatus: AcademicMateStatus;
  /** The student record's status, which decides the graduate chip and the blue dot. */
  studentStatus?: string | null;
  graduationYear?: number | null;
  verification: VerificationStatus;
  headline: string | null;
  /** Programme, university and so on, one short fact each. */
  facts: readonly HeroFact[];
  rating: number | null;
  reviewCount: number;
  stats: readonly HeroStat[];
  onBack?: () => void;
  /** The primary action: the request button, or the owner's edit buttons. */
  action: ReactNode;
};

/**
 * The profile's masthead for wide screens: a full-width banner, a large portrait, the name with its marks, one line of
 * facts, the headline, and the key figures set as a quiet strip along the bottom. Phones and tablets keep the compact card.
 */
export default function DesktopHero({ name, image, mateStatus, studentStatus, graduationYear, verification, headline, facts, rating, reviewCount, stats, onBack, action }: Props) {
  const graduate = graduateLabel(studentStatus);

  return (
    <section className="hidden overflow-hidden rounded-3xl border border-[#e2d9d0] bg-white shadow-[0_1px_2px_rgba(40,20,10,.04),0_18px_40px_-24px_rgba(80,20,30,.28)] lg:block">
      <div className="relative h-44 overflow-hidden bg-gradient-to-br from-[#8f2433] via-[#7d1f2a] to-[#3f0e15] xl:h-48">
        <svg aria-hidden="true" viewBox="0 0 1200 192" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <path d="M0 120C170 62 330 168 520 112S880 56 1200 118V192H0Z" fill="#fff" fillOpacity="0.06" />
          <path d="M0 150C200 104 360 188 560 146S900 100 1200 142V192H0Z" fill="#fff" fillOpacity="0.05" />
        </svg>
        <div aria-hidden="true" className="absolute -right-20 -top-28 h-80 w-80 rounded-full bg-[radial-gradient(closest-side,rgba(224,168,46,0.30),transparent)]" />
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Go back" title="Go back" className={`absolute left-5 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-black/15 text-white backdrop-blur-sm transition hover:bg-black/25 focus-visible:ring-offset-0 ${FOCUS}`}>
            <Icon name="arrowLeft" className="h-[18px] w-[18px]" />
          </button>
        ) : null}
      </div>

      <div className="px-10 pb-8">
        <div className="flex items-start gap-8">
          <div className="relative -mt-[4.5rem] shrink-0">
            {image ? (
              <Image src={image} alt={name} width={144} height={144} unoptimized className="h-36 w-36 rounded-full bg-white object-cover shadow-md ring-[6px] ring-white" />
            ) : (
              <div aria-hidden="true" className="flex h-36 w-36 items-center justify-center rounded-full bg-[#f2e9e4] font-display text-5xl text-[#7d1f2a] shadow-md ring-[6px] ring-white">{initials(name)}</div>
            )}
            <AvatarStatusDot tone={mateStatusTone(mateStatus, studentStatus)} />
          </div>

          <div className="min-w-0 flex-1 pt-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h1 className="font-heading font-semibold text-[32px] leading-[1.1] tracking-[-0.01em] text-[#282321]">{name}</h1>
              <VerificationBadge status={verification} size="lg" studentStatus={studentStatus} />
              {graduate ? <span title={graduateTitle(studentStatus, graduationYear) ?? undefined} className="rounded-full bg-[#fbf3e3] px-2.5 py-0.5 text-xs font-semibold text-[#8a6410] ring-1 ring-inset ring-[#ecd9a8]">{graduate}</span> : null}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              {rating !== null && reviewCount > 0 ? (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="star" className="h-4 w-4 fill-amber-500 text-amber-500" />
                  <span className="font-semibold text-[#282321]">{rating.toFixed(1)}</span>
                  <span className="text-[#6d6260]">({reviewsLabel(reviewCount)})</span>
                </span>
              ) : (
                <span className="text-[#6d6260]">No reviews yet</span>
              )}
            </div>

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

          <div className="w-60 shrink-0 pt-5">{action}</div>
        </div>

        <p className="mt-6 max-w-3xl text-base leading-7 text-[#3f3734]">{headline || "Academic support and tutoring"}</p>

        <dl className="mt-7 grid grid-cols-4 divide-x divide-[#eee6df] border-t border-[#eee6df] pt-6">
          {stats.map((stat, index) => (
            <div key={stat.label} className={`min-w-0 ${index === 0 ? "pr-6" : "px-6"}`}>
              <dd className="font-heading font-semibold text-[32px] leading-none text-[#7d1f2a]">{stat.value}</dd>
              <dt className="mt-1.5 text-xs font-medium text-[#6d6260]">{stat.label}</dt>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

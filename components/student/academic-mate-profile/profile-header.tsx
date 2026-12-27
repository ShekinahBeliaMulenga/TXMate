import Image from "next/image";
import type { ReactNode } from "react";
import { VerificationBadge } from "@/components/ui/verification-badge";
import { graduateLabel, graduateTitle } from "@/lib/graduate-rules";
import { AvatarStatusDot } from "@/components/ui/status-dot";
import { mateStatusTone } from "@/lib/status-dot";
import { experienceShort, initials, reviewsLabel } from "./format";
import { FOCUS, Icon, type IconName } from "./profile-ui";
import type { ProfileResponse } from "./types";

type Props = {
  profile: ProfileResponse["profile"];
  user: ProfileResponse["user"];
  student: ProfileResponse["student"];
  statistics: ProfileResponse["statistics"];
  onBack: () => void;
  /** The request button or the explanation shown instead of it. */
  action: ReactNode;
};

function StatTile({icon,value,label,}: {icon: IconName;value: string;label: string;}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-0.5 px-1 py-1.5 text-center">
      <Icon name={icon} className="h-4 w-4 text-[#7d1f2a]" />
      <dd className="mt-0.5 text-base font-semibold leading-none text-[#282321]">{value}</dd>
      <dt className="text-[11px] text-[#6d6260]">{label}</dt>
    </div>
  );
}

/** Banner, avatar, name, rating, headline, key numbers and the primary action. */
export default function ProfileHeader({ profile, user, student, statistics, onBack, action }: Props) {
  const hasRating = statistics.averageRating !== null && statistics.totalReviews > 0;
  const graduate = student ? graduateLabel(student.status) : null;
  const graduateHover = student ? graduateTitle(student.status, student.graduationYear) : null;
  const meta = student ? [student.programme.name, graduate ? null : `Year ${student.programmeYear.yearNumber}`, student.university.code].filter(Boolean).join(" · ") : null;

  return (
    <section className="overflow-hidden rounded-2xl border border-[#e2d9d0] bg-white shadow-sm">
      <div className="relative h-24 overflow-hidden bg-gradient-to-br from-[#8f2433] via-[#7d1f2a] to-[#4f121a] sm:h-28">
        <svg aria-hidden="true" viewBox="0 0 400 160" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <path d="M0 96C70 54 130 132 210 94S340 52 400 88V160H0Z" fill="#fff" fillOpacity="0.06" />
          <path d="M0 122C80 84 150 150 230 116S350 84 400 112V160H0Z" fill="#fff" fillOpacity="0.05" />
        </svg>
        <button
          type="button"
          onClick={onBack}
          aria-label="Go back"
          title="Go back"
          className={`absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/15 text-white backdrop-blur-sm transition hover:bg-black/25 focus-visible:ring-offset-0 ${FOCUS}`}
        >
          <Icon name="arrowLeft" className="h-[18px] w-[18px]" />
        </button>
      </div>

      <div className="relative bg-white px-4 pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="relative -mt-10 shrink-0 sm:-mt-12">
            {user.image ? (
              <Image src={user.image} alt={user.name} width={96} height={96} unoptimized className="h-20 w-20 rounded-full bg-white object-cover ring-4 sm:h-24 sm:w-24 ring-white" />
            ) : (
              <div aria-hidden="true" className="flex h-20 w-20 items-center justify-center rounded-full bg-[#f2e9e4] text-2xl sm:h-24 sm:w-24 sm:text-3xl font-semibold text-[#7d1f2a] ring-4 ring-white">
                {initials(user.name)}
              </div>
            )}
            <AvatarStatusDot tone={mateStatusTone(profile.status, student?.status)} />
          </div>
          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#f6e7e9] px-2.5 py-1 text-[11px] font-semibold text-[#7d1f2a]">
            <Icon name="handshake" className="h-3.5 w-3.5" />
            Academic Mate
          </span>
        </div>

        <h1 className="mt-2 font-heading font-semibold text-[19px] leading-tight text-[#282321]">{user.name}</h1>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#4e4742]">
          {hasRating ? (
            <span className="inline-flex items-center gap-1.5">
              <Icon name="star" className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
              <span className="font-semibold text-[#282321]">{statistics.averageRating!.toFixed(1)}</span>
              <span className="text-[#6d6260]">({reviewsLabel(statistics.totalReviews)})</span>
            </span>
          ) : (
            <span className="text-[#6d6260]">No reviews yet</span>
          )}
          <span aria-hidden="true" className="text-[#c9bdb4]">•</span>
          <VerificationBadge status={profile.verificationStatus} size="md" studentStatus={student?.status} />
          {graduate && <span title={graduateHover ?? undefined} className="inline-flex items-center gap-1.5 rounded-full bg-[#fbf3e3] px-2 py-px text-[11px] font-medium text-[#8a6410] ring-1 ring-inset ring-[#ecd9a8]">{graduate}</span>}
        </div>

        {meta ? <p className="mt-1.5 text-xs text-[#6d6260]">{meta}</p> : null}
        <p className="mt-2 text-[13px] leading-5 text-[#3f3734]">{profile.headline || "Academic support and tutoring"}</p>

        <dl className="mt-3 grid grid-cols-3 divide-x divide-[#eee6df] border-y border-[#eee6df] py-0.5">
          <StatTile icon="book" value={String(statistics.totalOfferings)} label="Courses" />
          <StatTile icon="quote" value={String(statistics.totalReviews)} label="Reviews" />
          <StatTile icon="hourglass" value={experienceShort(profile.yearsExperience)} label="Experience" />
        </dl>

        <div className="mt-3">{action}</div>
      </div>
    </section>
  );
}
import { AvatarStatusDotSkeleton } from "@/components/ui/status-dot";

const PULSE = "animate-pulse";
const CARD = `${PULSE} rounded-xl border border-[#e2d9d0] bg-white`;

/**
 * The loading state for every Academic Mate profile screen. It mirrors the finished page at both sizes: the compact card
 * on phones and tablets (`ProfileHeader`) and the full-width masthead on wide screens (`DesktopHero`), then the tab bar,
 * a content card and, on wide screens, the side column. Keep it in step with those two components.
 */
export default function ProfileSkeleton({ side = true }: { /** Show the side column on wide screens. */ side?: boolean }) {
  return (
    <div className="mx-auto max-w-6xl" aria-busy="true" aria-label="Loading profile">
      {/* Phones and tablets */}
      <div className="overflow-hidden rounded-2xl border border-[#e2d9d0] bg-white lg:hidden">
        <div className={`h-20 ${PULSE} bg-[#7d1f2a]/70 sm:h-24`} />
        <div className="px-4 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div className="relative -mt-10 shrink-0 sm:-mt-12">
              <div className={`h-20 w-20 rounded-full bg-[#eee7df] ring-4 ring-white sm:h-24 sm:w-24 ${PULSE}`} />
              <AvatarStatusDotSkeleton />
            </div>
            <div className={`mt-2 h-6 w-28 rounded-full bg-[#f1ece7] ${PULSE}`} />
          </div>
          <div className={`mt-2 h-6 w-44 rounded-lg bg-[#eee7df] ${PULSE}`} />
          <div className={`mt-2 h-3.5 w-56 max-w-full rounded bg-[#f1ece7] ${PULSE}`} />
          <div className={`mt-2 h-4 w-full rounded bg-[#f1ece7] ${PULSE}`} />
          <div className={`mt-3 h-14 rounded bg-[#f6f2ee] ${PULSE}`} />
          <div className={`mt-3 h-10 rounded-xl bg-[#f1ece7] ${PULSE}`} />
        </div>
      </div>

      {/* Wide screens */}
      <div className="hidden overflow-hidden rounded-3xl border border-[#e2d9d0] bg-white lg:block">
        <div className={`h-44 bg-[#7d1f2a]/70 xl:h-48 ${PULSE}`} />
        <div className="px-10 pb-8">
          <div className="flex items-start gap-8">
            <div className="relative -mt-[4.5rem] shrink-0">
              <div className={`h-36 w-36 rounded-full bg-[#eee7df] ring-[6px] ring-white ${PULSE}`} />
              <AvatarStatusDotSkeleton />
            </div>
            <div className="min-w-0 flex-1 pt-5">
              <div className={`h-10 w-80 max-w-full rounded-lg bg-[#eee7df] ${PULSE}`} />
              <div className={`mt-3 h-4 w-40 rounded bg-[#f1ece7] ${PULSE}`} />
              <div className={`mt-3 h-4 w-96 max-w-full rounded bg-[#f1ece7] ${PULSE}`} />
            </div>
            <div className="w-60 shrink-0 pt-5"><div className={`h-10 rounded-xl bg-[#f1ece7] ${PULSE}`} /></div>
          </div>
          <div className={`mt-6 h-5 w-full max-w-3xl rounded bg-[#f1ece7] ${PULSE}`} />
          <div className="mt-7 grid grid-cols-4 divide-x divide-[#eee6df] border-t border-[#eee6df] pt-6">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className={index === 0 ? "pr-6" : "px-6"}>
                <div className={`h-8 w-14 rounded bg-[#eee7df] ${PULSE}`} />
                <div className={`mt-2 h-3 w-16 rounded bg-[#f1ece7] ${PULSE}`} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={`mt-3 lg:mt-6 ${side ? "lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-7" : ""}`}>
        <div className="min-w-0 space-y-3 lg:space-y-4">
          <div className={`h-11 lg:h-[3.25rem] ${CARD}`} />
          <div className={`h-64 ${CARD}`} />
        </div>
        {side ? (
          <div className="hidden space-y-4 lg:block">
            <div className={`h-40 ${CARD}`} />
            <div className={`h-32 ${CARD}`} />
            <div className={`h-32 ${CARD}`} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

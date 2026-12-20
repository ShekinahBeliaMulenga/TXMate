import type { ReactNode } from "react";
import { weekdayLabel, weekdayOrder } from "./format";
import { Icon, type IconName } from "./profile-ui";
import type { Weekday } from "./types";

/** A quiet card for the right-hand column on wide screens. */
export function AsideCard({ title, icon, children }: { title: string; icon?: IconName; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#e2d9d0] bg-white p-5 shadow-[0_1px_2px_rgba(40,20,10,.03)]">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-[#282321]">
        {icon ? <Icon name={icon} className="h-4 w-4 text-[#7d1f2a]" /> : null}
        {title}
      </h2>
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

export type FactRow = { icon: IconName; label: string; value: string };

/** Label above value, one fact per row. */
export function FactList({ rows }: { rows: readonly FactRow[] }) {
  return (
    <dl className="space-y-3.5">
      {rows.map((row) => (
        <div key={row.label} className="flex items-start gap-3">
          <Icon name={row.icon} className="mt-0.5 h-4 w-4 shrink-0 text-[#7d1f2a]" />
          <div className="min-w-0">
            <dt className="text-xs text-[#7a6f6a]">{row.label}</dt>
            <dd className="text-[13px] font-medium leading-5 text-[#282321]">{row.value}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

/** Seven day chips; the days with at least one weekly slot are filled. */
export function WeekGlance({ days, slotCount }: { days: ReadonlySet<Weekday>; slotCount: number }) {
  return (
    <div>
      <ul className="grid grid-cols-7 gap-1.5" aria-label="Days with availability">
        {weekdayOrder.map((day) => {
          const on = days.has(day);
          return (
            <li key={day} title={`${weekdayLabel[day]}${on ? "" : " (not available)"}`} className={`flex h-9 items-center justify-center rounded-lg text-[11px] font-semibold ${on ? "bg-[#7d1f2a] text-white" : "bg-[#f4efea] text-[#a39a94]"}`}>
              <span aria-hidden="true">{weekdayLabel[day].slice(0, 2)}</span>
              <span className="sr-only">{weekdayLabel[day]}{on ? ", available" : ", not available"}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-2.5 text-xs text-[#6d6260]">{slotCount === 0 ? "No weekly times added yet." : `${slotCount} weekly ${slotCount === 1 ? "slot" : "slots"}. See the Availability tab for times.`}</p>
    </div>
  );
}

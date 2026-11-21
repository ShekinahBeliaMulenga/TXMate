"use client";

import { Svg } from "./form-ui";

/** Named steps. Finished steps can be reopened; later ones unlock as you go. */
export function Stepper({ steps, current, onJump }: { steps: readonly string[]; current: number; onJump: (step: number) => void }) {
  return (
    <nav aria-label="Progress" className="mb-6">
      <ol className="flex items-center">
        {steps.map((label, index) => {
          const done = index < current;
          const active = index === current;
          const last = index === steps.length - 1;
          return (
            <li key={label} className={`flex items-center ${last ? "" : "flex-1"}`}>
              <button type="button" disabled={!done} onClick={() => onJump(index)} aria-current={active ? "step" : undefined} className="flex items-center gap-2 rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 enabled:cursor-pointer disabled:cursor-default">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors duration-300 ${done ? "bg-[#7d1f2a] text-white" : active ? "border-2 border-[#7d1f2a] bg-white text-[#7d1f2a]" : "border border-[#d8cec5] bg-white text-[#9a8e86]"}`}>
                  {done ? <Svg className="h-3.5 w-3.5" d="M5 13l4 4L19 7" /> : index + 1}
                </span>
                <span className={`${active ? "inline" : "hidden sm:inline"} whitespace-nowrap text-xs ${active ? "font-semibold text-[#241f1c]" : "font-medium text-[#756b65]"}`}>{label}</span>
              </button>
              {!last && <span aria-hidden="true" className="mx-2 h-0.5 flex-1 overflow-hidden rounded-full bg-[#e6ddd5]"><span className={`block h-full bg-[#7d1f2a] transition-[width] duration-500 ${done ? "w-full" : "w-0"}`} /></span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

const TAB_ICONS = {
  user: "M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.5 20.118a7.5 7.5 0 0115 0A18.7 18.7 0 0112 21.75c-2.676 0-5.216-.584-7.5-1.632z",
  briefcase: "M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0",
  cap: "M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342M6.75 15a.75.75 0 100-1.5.75.75 0 000 1.5zm0 0v-3.675A55.378 55.378 0 0112 8.443m-7.007 11.55A5.981 5.981 0 006.75 15.75v-1.5",
  eye: "M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178zM15 12a3 3 0 11-6 0 3 3 0 016 0z",
};
const TABS = [
  { label: "About you", icon: TAB_ICONS.user },
  { label: "Experience", icon: TAB_ICONS.briefcase },
  { label: "Qualifications", icon: TAB_ICONS.cap },
  { label: "Visibility", icon: TAB_ICONS.eye },
];

/**
 * Switches between sections while editing an existing profile: a segmented control whose white
 * highlight slides to the chosen section. Names stay visible at every size, in tiny type on phones.
 */
export function EditTabs({ current, onSelect, counts }: { current: number; onSelect: (step: number) => void; counts: number[] }) {
  return (
    <nav aria-label="Profile sections" className="mb-6">
      <div className="relative grid grid-cols-4 rounded-xl bg-[#efe8e2] p-1">
        <span aria-hidden="true" className="absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/4)] rounded-lg bg-white shadow-sm ring-1 ring-black/5 transition-transform duration-300 ease-out motion-reduce:transition-none" style={{ transform: `translateX(${current * 100}%)` }} />
        {TABS.map((tab, index) => {
          const active = index === current;
          return (
            <button key={tab.label} type="button" onClick={() => onSelect(index)} aria-current={active ? "page" : undefined} aria-label={tab.label} className={`relative z-10 flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 sm:flex-row sm:gap-1.5 sm:px-1.5 sm:py-2.5 ${active ? "text-[#7d1f2a]" : "text-[#6b625c] hover:text-[#241f1c]"}`}>
              <Svg className="h-4 w-4 shrink-0" d={tab.icon} />
              {/* Tiny on phones so every name fits on one line, even at 320px wide. */}
              <span className="inline-flex max-w-full items-center gap-1 text-[9px] font-semibold leading-none min-[400px]:text-[10px] sm:text-[13px]">
                <span className="whitespace-nowrap">{tab.label}</span>
                {counts[index] > 0 && <span className={`rounded-full px-1 text-[9px] font-bold tabular-nums sm:px-1.5 sm:text-[11px] ${active ? "bg-[#7d1f2a] text-white" : "bg-white/70 text-[#584c45]"}`}>{counts[index]}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { dashboardFor, type AppMode } from "@/lib/app-mode";
import { writeMode } from "@/lib/client/app-mode";

const OPTIONS: { mode: AppMode; label: string }[] = [
  { mode: "STUDENT", label: "Student" },
  { mode: "MATE", label: "Academic Mate" },
];

/** Switches between a person's student side and their Academic Mate side. It saves the choice and opens that side's dashboard. */
export default function ModeSwitch({ mode, onNavigate }: { mode: AppMode; onNavigate?: () => void }) {
  const router = useRouter();
  function choose(next: AppMode) {
    if (next === mode) return;
    writeMode(next);
    router.push(dashboardFor(next));
    onNavigate?.();
  }
  return (
    <div role="group" aria-label="Use TXMate as" className="grid grid-cols-2 gap-0.5 rounded-full bg-[#f4eceb] p-1">
      {OPTIONS.map((option) => (
        <button
          key={option.mode}
          type="button"
          aria-pressed={mode === option.mode}
          onClick={() => choose(option.mode)}
          className={`min-h-9 truncate rounded-full px-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 ${mode === option.mode ? "bg-white text-[#7d1f2a] shadow-sm" : "text-[#625954] hover:text-[#282321]"}`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

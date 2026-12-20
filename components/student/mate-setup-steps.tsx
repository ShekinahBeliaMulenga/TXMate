"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { readJsonOrNull } from "@/lib/client/read-json";
import { actionableSteps, buildSetupSteps, isSetupFacts, type SetupStep, type SetupStepId, type SetupStepState } from "@/lib/mate-setup-steps";

const MARK: Record<SetupStepState, { icon: "check" | "clock" | "alert" | null; tone: string }> = {
  done: { icon: "check", tone: "bg-emerald-100 text-emerald-700" },
  waiting: { icon: "clock", tone: "bg-amber-100 text-amber-700" },
  attention: { icon: "alert", tone: "bg-red-100 text-red-700" },
  todo: { icon: null, tone: "border border-[#cdbfb6] bg-white text-transparent" },
};

function StepRow({ step }: { step: SetupStep }) {
  const mark = MARK[step.state];
  const finished = step.state === "done";
  return (
    <li>
      <Link href={step.href} className="flex items-center gap-3 rounded-lg py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/30">
        <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${mark.tone}`}>{mark.icon ? <Icon name={mark.icon} className="h-3 w-3" /> : null}</span>
        <span className="min-w-0 flex-1">
          <span className={`block font-semibold ${finished ? "text-[#8a7f7a] line-through decoration-[#cdbfb6]" : "text-[#241f1c]"}`}>{step.title}</span>
          {!finished && <span className="block text-xs text-[#6b625c]">{step.text}</span>}
        </span>
        <span aria-hidden="true" className="text-[#7d1f2a]">›</span>
      </Link>
    </li>
  );
}

/**
 * The Academic Mate's setup checklist. It reads what is saved, so it stays on the page until each step is done
 * (and disappears once all are), whatever device or session the mate comes back on. Renders nothing while loading or
 * if the facts cannot be loaded: a missing checklist is better than a wrong one.
 */
export default function MateSetupSteps({ skip = [], className = "" }: { skip?: SetupStepId[]; className?: string }) {
  const [steps, setSteps] = useState<SetupStep[] | null>(null);
  const titleId = useId();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch("/api/student/academic-mate/setup", { cache: "no-store", headers: { Accept: "application/json" } });
        if (!response.ok) return;
        const facts = await readJsonOrNull(response);
        if (!cancelled && isSetupFacts(facts)) setSteps(buildSetupSteps(facts));
      } catch {
        /* The checklist is a convenience; stay hidden. */
      }
    })();
    return () => { cancelled = true; };
  }, []);

  if (!steps) return null;
  const shown = steps.filter((step) => !skip.includes(step.id));
  const todo = actionableSteps(shown);
  if (todo.length === 0) return null;
  const done = shown.filter((step) => step.state === "done").length;

  return (
    <section aria-labelledby={titleId} className={`rounded-xl bg-[#f3ebe6] px-4 py-3.5 ${className}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={titleId} className="text-sm font-semibold text-[#241f1c]">Finish setting up</h2>
        <span className="text-xs tabular-nums text-[#6b625c]">{done} of {shown.length} done</span>
      </div>
      <p className="mt-0.5 text-xs text-[#6b625c]">Students can find and book you once you have a course and times. Verification builds trust.</p>
      <ul className="mt-2 divide-y divide-[#e4d8d0]">{shown.map((step) => <StepRow key={step.id} step={step} />)}</ul>
    </section>
  );
}

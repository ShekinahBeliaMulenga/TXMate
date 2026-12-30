"use client";

import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { HELP_TABS, type HelpTabId } from "@/lib/help-tabs";
import { Faq } from "./faq";
import HelpAssistant from "./help-assistant";
import { MyReports } from "./my-reports";
import { ReportForm } from "./report-form";
import { errorMessage, requestJson } from "@/lib/client/api";
import type { StudentReport } from "@/lib/student-support";

/** Quick answers, a form to report a problem, and the person's earlier reports with the team's replies. */
export function HelpScreen({ initialTab = "answers" }: { initialTab?: HelpTabId }) {
  const [reports, setReports] = useState<StudentReport[]>([]);
  const [loadError, setLoadError] = useState("");
  // False until the first answer (or failure) arrives, so the list can show a placeholder rather than "no reports".
  const [loaded, setLoaded] = useState(false);
  // Bumping this reloads the list after a report or a message was sent.
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);
  const [tab, setTab] = useState<HelpTabId>(initialTab);
  const [openId, setOpenId] = useState<string | null>(null);

  /** After a report is sent, show it as a conversation so the person sees it landed. */
  function afterSent(id?: string) {
    reload();
    setOpenId(id ?? null);
    setTab("reports");
  }

  /** Left and Right move between the tabs, as in any tab list. */
  function onTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const index = HELP_TABS.findIndex((item) => item.id === tab);
    const next = HELP_TABS[(index + (event.key === "ArrowRight" ? 1 : HELP_TABS.length - 1)) % HELP_TABS.length];
    setTab(next.id);
    document.getElementById(`help-tab-${next.id}`)?.focus();
  }

  useEffect(() => {
    let cancelled = false;
    requestJson<{ reports?: StudentReport[]; error?: string }>("/api/student/support", "Unable to load your reports.")
      .then((body) => {
        if (cancelled) return;
        const list = body.reports ?? [];
        setReports(list);
        setLoaded(true);
        // A conversation that is no longer in the list (for example after an error) goes back to the list.
        setOpenId((current) => (current && list.some((report) => report.id === current) ? current : null));
        setLoadError("");
      })
      .catch((cause) => {
        if (!cancelled) {
          setLoadError(errorMessage(cause, "Unable to load your reports."));
          setLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  return (
    <main className="min-h-[calc(100dvh-3.5rem)] bg-[#f9f8f6] px-3 pb-10 pt-4 text-[#282321] sm:px-5 lg:pt-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <header>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Help</h1>
          <p className="mt-1 text-sm text-[#756b65]">Find a quick answer, or tell the TXMate team about a problem.</p>
        </header>
        <div role="tablist" aria-label="Help sections" onKeyDown={onTabKeyDown} className="grid grid-cols-3 rounded-xl bg-[#e2d9d0]/40 p-1">
          {HELP_TABS.map((item) => {
            const selected = tab === item.id;
            const count = item.id === "reports" ? reports.length : 0;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`help-tab-${item.id}`}
                aria-selected={selected}
                aria-controls={`help-panel-${item.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setTab(item.id)}
                className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#7d1f2a] ${selected ? "bg-white text-[#282321] shadow-sm ring-1 ring-black/5" : "text-[#6d6260] hover:bg-white/50 hover:text-[#282321]"}`}
              >
                <Icon name={item.icon} className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {count > 0 && <span className="rounded-full bg-[#f6e7e9] px-1.5 text-[11px] font-semibold text-[#7d1f2a]">{count}</span>}
              </button>
            );
          })}
        </div>
        {loadError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">{loadError}</p>}
        <div role="tabpanel" id={`help-panel-${tab}`} aria-labelledby={`help-tab-${tab}`}>
          {tab === "answers" && (
            <div className="space-y-6">
              <section aria-labelledby="assistant-heading">
                <h2 id="assistant-heading" className="font-display font-normal text-xl text-[#282321]">Ask Sheks</h2>
                <p className="mt-0.5 text-[13px] text-[#756b65]">Type a question and Sheks will answer it from TXMate&apos;s help topics.</p>
                <HelpAssistant className="mt-2 h-[26rem] overflow-hidden rounded-xl border border-[#e8e0d9]" />
              </section>
              <Faq />
            </div>
          )}
          {tab === "report" && <ReportForm onSent={afterSent} />}
          {tab === "reports" && <MyReports loading={!loaded} reports={reports} openId={openId} onOpen={setOpenId} onChanged={reload} onReport={() => setTab("report")} />}
        </div>
      </div>
    </main>
  );
}

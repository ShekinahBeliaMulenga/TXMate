"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { readJson } from "@/lib/client/read-json";
import SelectSheet from "@/components/student/select-sheet";
import { Icon } from "@/components/ui/icon";
import ReportPreview, { type PreviewFile } from "@/components/student/reports/report-preview";
import ReportSummary from "@/components/student/reports/report-summary";
import type { ReportSummaryFigures } from "@/lib/attendance-report-view";

type Role = "student" | "mate";
type PeriodKey = "week" | "month" | "last-month" | "30d" | "year" | "all" | "custom";
type Summary = ReportSummaryFigures;
type CourseRow = { code: string; name: string; total: number; completed: number; noShow: number; cancelled: number; hours: number };
type PersonRow = { name: string; total: number; completed: number; noShow: number; cancelled: number };
type ReportData = {
  role: Role; availableRoles: { student: boolean; mate: boolean }; period: { key: string; label: string };
  summary: Summary; byCourse: CourseRow[]; byPerson: PersonRow[]; personTotal: number;
};

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "last-month", label: "Last month" },
  { key: "30d", label: "Last 30 days" },
  { key: "year", label: "This year" },
  { key: "all", label: "All time" },
  { key: "custom", label: "Custom range" },
];

function BreakdownRow({ title, detail, figures }: { title: string; detail?: string; figures: string }) {
  return (
    <li className="flex items-center justify-between gap-3 px-3 py-2">
      <div className="min-w-0">
        <p className="truncate text-[13px] font-medium leading-4 text-[#282321]">{title}</p>
        {detail && <p className="truncate text-[11px] leading-4 text-[#81766f]">{detail}</p>}
      </div>
      <p className="shrink-0 text-right text-[11px] leading-4 tabular-nums text-[#625954]">{figures}</p>
    </li>
  );
}

/** The person's own attendance numbers for a chosen period, with PDF and CSV downloads. */
export default function AttendanceReportPage() {
  const [role, setRole] = useState<Role | null>(null);
  const [period, setPeriod] = useState<PeriodKey>("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState<{ key: string; data: ReportData | null; error: string | null } | null>(null);
  const [downloading, setDownloading] = useState<"pdf" | "csv" | "preview" | null>(null);
  const [downloadError, setDownloadError] = useState("");
  const [preview, setPreview] = useState<(PreviewFile & { blob: Blob }) | null>(null);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  const customReady = period !== "custom" || (Boolean(from) && Boolean(to));
  const queryString = useCallback((format: "json" | "csv" | "pdf") => {
    const params = new URLSearchParams({ format, period });
    if (role) params.set("role", role);
    if (period === "custom") { params.set("from", from); params.set("to", to); }
    return `/api/student/reports/attendance?${params.toString()}`;
  }, [role, period, from, to]);
  const key = `${role ?? "default"}|${period}|${from}|${to}`;

  useEffect(() => {
    if (!customReady) return;
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch(queryString("json"), { cache: "no-store", signal: controller.signal });
        const body = (await readJson(response)) as ReportData & { error?: string };
        if (!response.ok) throw new Error(body.error || "Unable to load the report.");
        setResult({ key, data: body, error: null });
      } catch (cause) {
        if (controller.signal.aborted) return;
        setResult({ key, data: null, error: cause instanceof Error ? cause.message : "Unable to load the report." });
      }
    })();
    return () => controller.abort();
  }, [key, customReady, queryString]);

  const current = result?.key === key ? result : null;
  const loading = customReady && !current;
  const data = current?.data ?? null;
  const activeRole: Role | null = role ?? data?.role ?? null;
  const mate = activeRole === "mate";
  const both = Boolean(data?.availableRoles.student && data?.availableRoles.mate);

  /** Asks the server for the file. Each file is issued with its own verification code. */
  async function fetchFile(format: "pdf" | "csv"): Promise<{ blob: Blob; filename: string }> {
    const response = await fetch(queryString(format), { cache: "no-store" });
    if (!response.ok) {
      let message = "We couldn't prepare that file.";
      try { message = ((await readJson(response)) as { error?: string }).error || message; } catch (cause) { if (cause instanceof Error) message = cause.message; }
      throw new Error(message);
    }
    const blob = await response.blob();
    const match = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "");
    return { blob, filename: match?.[1] ?? `txmate-attendance.${format}` };
  }

  function saveFile(blob: Blob, filename: string) {
    const link = document.createElement("a");
    const href = URL.createObjectURL(blob);
    link.href = href;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
  }

  async function download(format: "pdf" | "csv") {
    if (downloading) return;
    setDownloading(format); setDownloadError("");
    try {
      const file = await fetchFile(format);
      saveFile(file.blob, file.filename);
    } catch (cause) {
      setDownloadError(cause instanceof Error ? cause.message : "We couldn't prepare that file.");
    } finally {
      setDownloading(null);
    }
  }

  async function openPreview() {
    if (downloading || preview) return;
    setDownloading("preview"); setDownloadError("");
    try {
      const file = await fetchFile("pdf");
      setPreview({ ...file, url: URL.createObjectURL(file.blob) });
    } catch (cause) {
      setDownloadError(cause instanceof Error ? cause.message : "We couldn't prepare that file.");
    } finally {
      setDownloading(null);
    }
  }

  const s = data?.summary;
  return (
    <main className="min-h-[calc(100dvh-3.5rem)] bg-[#f9f8f6] px-3 pb-10 pt-4 text-[#282321] sm:px-5 lg:pt-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-3">
          <Link href="/student/sessions" aria-label="Back to sessions" title="Back to sessions" className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#7d1f2a] transition hover:bg-[#7d1f2a]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2">
              <Icon name="arrowLeft" className="h-5 w-5" />
          </Link>
        </div>
        <header>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Attendance report</h1>
          <p className="mt-1 text-sm text-[#756a63]">Your sessions, attendance and hours. Download it as a PDF or a spreadsheet.</p>
        </header>

        <section aria-label="Report options" className="mt-4 rounded-xl border border-[#e8e0d9] bg-white p-3">
          {both && (
            <div role="group" aria-label="Report for" className="mb-3 grid grid-cols-2 gap-0.5 rounded-lg bg-[#efeae5] p-0.5">
              {([["student", "As a student"], ["mate", "As an Academic Mate"]] as const).map(([value, label]) => (
                <button key={value} type="button" aria-pressed={activeRole === value} onClick={() => setRole(value)} className={`min-h-9 rounded-md px-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 ${activeRole === value ? "bg-white text-[#7d1f2a] shadow-sm" : "text-[#6f655f] hover:text-[#282321]"}`}>{label}</button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-end gap-2.5">
            <div className="min-w-40 flex-1">
              <label htmlFor="report-period" className="mb-1 block text-xs font-medium text-stone-700">Period</label>
              <SelectSheet id="report-period" label="Period" value={period} onChange={setPeriod} options={PERIODS.map((item) => ({ value: item.key, label: item.label }))} className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm font-medium focus:border-[#7d1f2a] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/30" />
            </div>
            {period === "custom" && (
              <>
                <div className="min-w-36 flex-1">
                  <label htmlFor="report-from" className="mb-1 block text-xs font-medium text-stone-700">From</label>
                  <input id="report-from" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-[#7d1f2a] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/30" />
                </div>
                <div className="min-w-36 flex-1">
                  <label htmlFor="report-to" className="mb-1 block text-xs font-medium text-stone-700">To</label>
                  <input id="report-to" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm focus:border-[#7d1f2a] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/30" />
                </div>
              </>
            )}
          </div>
          {data && <p className="mt-2 text-xs text-[#81766f]">Showing <span className="font-semibold text-[#584c45]">{data.period.label}</span> (Zambian time)</p>}
        </section>

        {!customReady && <p className="mt-4 rounded-xl border border-dashed border-[#dcd1c8] bg-white px-4 py-6 text-center text-xs text-[#756b65]">Choose a start and an end date to see the report.</p>}
        {loading && <div role="status" aria-busy="true" className="mt-4"><span className="sr-only">Loading report</span><div className="h-48 animate-pulse rounded-xl bg-[#efe9e3] motion-reduce:animate-none" /></div>}
        {current?.error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">{current.error}</p>}

        {data && s && (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => void openPreview()} disabled={downloading !== null} className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl border border-[#e1d8d0] bg-white px-4 text-[13px] font-semibold text-[#7d1f2a] transition hover:bg-[#faf7f5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 disabled:opacity-60 sm:flex-none"><Icon name="eye" className="h-4 w-4" />{downloading === "preview" ? "Preparing preview…" : "Preview"}</button>
              <button type="button" onClick={() => void download("pdf")} disabled={downloading !== null} className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-[#7d1f2a] px-4 text-[13px] font-semibold text-white transition hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2 disabled:opacity-60 sm:flex-none">{downloading === "pdf" ? "Preparing PDF…" : "Download PDF"}</button>
              <button type="button" onClick={() => void download("csv")} disabled={downloading !== null} className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border border-[#e1d8d0] bg-white px-4 text-[13px] font-semibold text-[#625954] transition hover:bg-[#faf7f5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 disabled:opacity-60 sm:flex-none">{downloading === "csv" ? "Preparing CSV…" : "Download CSV"}</button>
            </div>
            <p className="mt-2 text-xs leading-5 text-[#8a7f7a]">Every PDF and CSV carries a verification code. Anyone you share it with can check it on the <a href="/verify" target="_blank" rel="noopener" className="font-medium text-[#7d1f2a] underline-offset-2 hover:underline">TXMate verify page</a>.</p>
            {downloadError && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">{downloadError}</p>}

            {s.total === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-[#dcd1c8] bg-white px-4 py-8 text-center text-xs leading-5 text-[#756b65]">No sessions fall in this period. Try a longer one, such as All time.</p>
            ) : (
              <>
                <div className="mt-4"><ReportSummary summary={s} mate={mate} /></div>
                <p className="mt-3 text-[11px] leading-4 text-[#9a8e86]">Attendance rate is completed sessions divided by completed plus no-show sessions. Cancelled, upcoming and unresolved sessions are not counted in the rate.</p>

                {data.byCourse.length > 0 && (
                  <section className="mt-5" aria-labelledby="report-courses">
                    <h2 id="report-courses" className="mb-1.5 text-xs font-semibold text-[#7d1f2a]">By course</h2>
                    <ul className="divide-y divide-[#f1eae5] overflow-hidden rounded-xl border border-[#e8e0d9] bg-white">
                      {data.byCourse.map((c) => <BreakdownRow key={c.code} title={`${c.code} ${c.name}`} detail={`${c.hours} h completed`} figures={`${c.completed} of ${c.total} completed${c.noShow ? ` · ${c.noShow} no-show` : ""}${c.cancelled ? ` · ${c.cancelled} cancelled` : ""}`} />)}
                    </ul>
                  </section>
                )}
                {data.byPerson.length > 0 && (
                  <section className="mt-5" aria-labelledby="report-people">
                    <h2 id="report-people" className="mb-1.5 text-xs font-semibold text-[#7d1f2a]">By {mate ? "student" : "Academic Mate"}{data.personTotal > data.byPerson.length ? ` (top ${data.byPerson.length} of ${data.personTotal})` : ""}</h2>
                    <ul className="divide-y divide-[#f1eae5] overflow-hidden rounded-xl border border-[#e8e0d9] bg-white">
                      {data.byPerson.map((p, index) => <BreakdownRow key={`${p.name}-${index}`} title={p.name} figures={`${p.completed} of ${p.total} completed${p.noShow ? ` · ${p.noShow} no-show` : ""}${p.cancelled ? ` · ${p.cancelled} cancelled` : ""}`} />)}
                    </ul>
                  </section>
                )}
              </>
            )}
          </>
        )}
      </div>
      {preview && (
        <ReportPreview
          file={preview}
          onDownload={() => saveFile(preview.blob, preview.filename)}
          onClose={() => setPreview(null)}
        />
      )}
    </main>
  );
}

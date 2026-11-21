"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { readJson } from "@/lib/client/read-json";

type Role = "student" | "mate";
type PeriodKey = "week" | "month" | "last-month" | "30d" | "year" | "all" | "custom";
type Summary = {
  total: number; completed: number; noShow: number; cancelled: number; cancelledByYou: number; cancelledByOther: number;
  needsReview: number; noResponse: number; awaiting: number; upcoming: number; rescheduled: number;
  attendanceRate: number | null; hoursCompleted: number; courses: number; people: number;
  groupSessions: number | null; oneOnOneSessions: number | null; averageGroupSize: number | null;
};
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

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border border-[#e8e0d9] bg-white px-3 py-2.5">
      <p className="text-[11px] leading-4 text-[#81766f]">{label}</p>
      <p className="mt-0.5 text-xl font-bold leading-6 tabular-nums text-[#282321]">{value}</p>
      {sub && <p className="mt-0.5 truncate text-[10px] leading-4 text-[#9a8e86]">{sub}</p>}
    </div>
  );
}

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
  const [downloading, setDownloading] = useState<"pdf" | "csv" | null>(null);
  const [downloadError, setDownloadError] = useState("");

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

  async function download(format: "pdf" | "csv") {
    if (downloading) return;
    setDownloading(format); setDownloadError("");
    try {
      const response = await fetch(queryString(format), { cache: "no-store" });
      if (!response.ok) {
        let message = "We couldn't prepare that file.";
        try { message = ((await readJson(response)) as { error?: string }).error || message; } catch (cause) { if (cause instanceof Error) message = cause.message; }
        throw new Error(message);
      }
      const blob = await response.blob();
      const match = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "");
      const link = document.createElement("a");
      const href = URL.createObjectURL(blob);
      link.href = href;
      link.download = match?.[1] ?? `txmate-attendance.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 10_000);
    } catch (cause) {
      setDownloadError(cause instanceof Error ? cause.message : "We couldn't prepare that file.");
    } finally {
      setDownloading(null);
    }
  }

  const s = data?.summary;
  const tiles = useMemo(() => {
    if (!s) return [];
    const unresolved = s.needsReview + s.noResponse + s.awaiting;
    return [
      { label: "Sessions", value: String(s.total) },
      { label: "Completed", value: String(s.completed) },
      { label: "Attendance rate", value: s.attendanceRate === null ? "-" : `${s.attendanceRate}%`, sub: "Completed of finished" },
      { label: "Hours completed", value: String(s.hoursCompleted) },
      { label: mate ? "Student no-shows" : "No-shows", value: String(s.noShow) },
      { label: "Cancelled", value: String(s.cancelled), sub: s.cancelled > 0 ? `You ${s.cancelledByYou}, other ${s.cancelledByOther}` : undefined },
      { label: "Upcoming", value: String(s.upcoming) },
      { label: "Unresolved", value: String(unresolved), sub: unresolved > 0 ? "Awaiting, review or no reply" : undefined },
      { label: "Courses", value: String(s.courses) },
      { label: mate ? "Students" : "Academic Mates", value: String(s.people) },
      { label: "Time rescheduled", value: String(s.rescheduled) },
      ...(mate ? [{ label: "Group sessions", value: String(s.groupSessions ?? 0), sub: s.averageGroupSize !== null ? `Average size ${s.averageGroupSize}` : `One-on-one ${s.oneOnOneSessions ?? 0}` }] : []),
    ];
  }, [s, mate]);

  return (
    <main className="min-h-[calc(100dvh-3.5rem)] bg-[#f9f8f6] px-3 pb-10 pt-4 text-[#282321] sm:px-5 lg:pt-6">
      <div className="mx-auto max-w-2xl">
        <div className="mb-3">
          <Link href="/student/sessions" aria-label="Back to sessions" title="Back to sessions" className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#7d1f2a] transition hover:bg-[#7d1f2a]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 6-6 6 6 6" /></svg>
          </Link>
        </div>
        <header>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Attendance report</h1>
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
              <select id="report-period" value={period} onChange={(event) => setPeriod(event.target.value as PeriodKey)} className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm font-medium focus:border-[#7d1f2a] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/30">
                {PERIODS.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
              </select>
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
        {loading && <div role="status" aria-busy="true" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4"><span className="sr-only">Loading report…</span>{Array.from({ length: 8 }, (_, i) => <div key={i} className="h-[62px] animate-pulse rounded-xl bg-[#efe9e3] motion-reduce:animate-none" />)}</div>}
        {current?.error && <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">{current.error}</p>}

        {data && s && (
          <>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => void download("pdf")} disabled={downloading !== null} className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-[#7d1f2a] px-4 text-[13px] font-semibold text-white transition hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2 disabled:opacity-60 sm:flex-none">{downloading === "pdf" ? "Preparing PDF…" : "Download PDF"}</button>
              <button type="button" onClick={() => void download("csv")} disabled={downloading !== null} className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border border-[#e1d8d0] bg-white px-4 text-[13px] font-semibold text-[#625954] transition hover:bg-[#faf7f5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 disabled:opacity-60 sm:flex-none">{downloading === "csv" ? "Preparing CSV…" : "Download CSV"}</button>
            </div>
            {downloadError && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">{downloadError}</p>}

            {s.total === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-[#dcd1c8] bg-white px-4 py-8 text-center text-xs leading-5 text-[#756b65]">No sessions fall in this period. Try a longer one, such as All time.</p>
            ) : (
              <>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {tiles.map((tile) => <Tile key={tile.label} {...tile} />)}
                </div>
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
    </main>
  );
}

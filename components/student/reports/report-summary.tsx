import { buildSummaryView, type ReportSummaryFigures } from "@/lib/attendance-report-view";

/** The key figures on one line, then the remaining figures as a compact list. */
export default function ReportSummary({ summary, mate }: { summary: ReportSummaryFigures; mate: boolean }) {
  const { headline, rows } = buildSummaryView(summary, mate);
  return (
    <section aria-label="Summary" className="overflow-hidden rounded-xl border border-[#e8e0d9] bg-white">
      <dl className="grid grid-cols-3 divide-x divide-[#f1eae5] border-b border-[#f1eae5]">
        {headline.map((item) => (
          <div key={item.label} className="px-3 py-3 text-center">
            <dd className="text-xl font-semibold leading-6 tabular-nums text-[#282321]">{item.value}</dd>
            <dt className="mt-0.5 text-[11px] leading-4 text-[#81766f]">{item.label}</dt>
          </div>
        ))}
      </dl>
      <dl className="grid grid-cols-1 gap-x-6 px-3 py-1.5 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label} className="flex items-baseline justify-between gap-3 border-b border-[#f6f1ec] py-1.5 text-[13px] last:border-b-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-b-0">
            <dt className="min-w-0 text-[#625954]">
              {row.label}
              {row.note && <span className="ml-1.5 text-[11px] text-[#9a8e86]">{row.note}</span>}
            </dt>
            <dd className="shrink-0 font-semibold tabular-nums text-[#282321]">{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

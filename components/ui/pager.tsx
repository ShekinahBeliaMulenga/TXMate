type PagerProps = {
  page: number;
  totalPages: number;
  /** Zero-based index of the first item on this page, and the index after the last. */
  start: number;
  end: number;
  total: number;
  onPage: (page: number) => void;
  className?: string;
};

const BUTTON = "rounded-lg border border-[#d8cec5] bg-white px-3 py-1.5 text-xs font-semibold text-[#4e4742] transition hover:bg-[#f6f1ec] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/30 disabled:cursor-not-allowed disabled:opacity-40";

/** Previous and Next with a "Showing 1–6 of 14" line. Renders nothing when everything fits on one page. */
export default function Pager({ page, totalPages, start, end, total, onPage, className = "" }: PagerProps) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pages" className={`flex flex-wrap items-center justify-between gap-2 ${className}`}>
      <p className="text-xs text-[#7a6f6a]" aria-live="polite">Showing {start + 1}–{end} of {total}</p>
      <div className="flex items-center gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className={BUTTON}>Previous</button>
        <span className="text-xs tabular-nums text-[#6d6260]">{page} / {totalPages}</span>
        <button type="button" disabled={page >= totalPages} onClick={() => onPage(page + 1)} className={BUTTON}>Next</button>
      </div>
    </nav>
  );
}

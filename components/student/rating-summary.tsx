import { Star } from "./review-form";

const STARS = [5, 4, 3, 2, 1] as const;

/** Overall rating and how the ratings are spread, in one tight row. No box around it. */
export default function RatingSummary({
  average,
  count,
  distribution,
}: {
  average: number | null;
  count: number;
  distribution?: Partial<Record<string, number>>;
}) {
  if (count <= 0 || average === null) return null;

  const rounded = Math.round(average);

  return (
    <div
      className="mb-3 flex items-center gap-4 border-b border-[#efe8e1] pb-3"
      aria-label={`Rated ${average.toFixed(1)} out of 5 from ${count} ${count === 1 ? "review" : "reviews"}`}
    >
      <div className="flex w-20 shrink-0 flex-col items-center">
        <p className="font-heading font-semibold text-2xl leading-none text-[#282321] tabular-nums">{average.toFixed(1)}</p>
        <div className="mt-1 flex items-center gap-0.5" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} filled={n <= rounded} className="h-3 w-3" />
          ))}
        </div>
        <p className="mt-0.5 text-[11px] text-[#756b65]">
          {count} {count === 1 ? "review" : "reviews"}
        </p>
      </div>

      {distribution && (
        <ul className="min-w-0 flex-1 space-y-0.5">
          {STARS.map((n) => {
            const value = distribution[String(n)] ?? 0;
            const percent = Math.min(100, Math.round((value / count) * 100));

            return (
              <li key={n} className="flex items-center gap-1.5 text-[11px] text-[#625954]">
                <span className="w-2.5 text-right tabular-nums">{n}</span>
                <Star filled className="h-2.5 w-2.5 shrink-0" />
                <span
                  className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[#ece5de]"
                  role="img"
                  aria-label={`${value} ${value === 1 ? "review" : "reviews"} with ${n} stars`}
                >
                  <span className="block h-full rounded-full bg-amber-400" style={{ width: `${percent}%` }} />
                </span>
                <span className="w-5 text-right tabular-nums text-[#8a7f7a]">{value}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Counting helpers for the admin user page. Plain functions, so they run without a database. */
export type Tally = { total: number; byKey: Record<string, number> };

/** Turns grouped rows ({ status, _count }) into a total and a count per key. */
export function tally(rows: Array<{ key: string; count: number }>): Tally {
  const byKey: Record<string, number> = {};
  let total = 0;
  for (const row of rows) {
    byKey[row.key] = (byKey[row.key] ?? 0) + row.count;
    total += row.count;
  }
  return { total, byKey };
}

/** One decimal, or null when there is nothing to average. */
export function roundedAverage(value: number | null | undefined, count: number): number | null {
  if (!count || value === null || value === undefined || !Number.isFinite(value)) return null;
  return Math.round(value * 10) / 10;
}

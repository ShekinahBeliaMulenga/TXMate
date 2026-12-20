/** Which slice of a list belongs on a page. A page number that is out of range (after a delete or a search) is clamped, never empty. */
export function pageWindow(total: number, page: number, perPage: number) {
  const size = Math.max(1, Math.floor(perPage) || 1);
  const count = Math.max(0, Math.floor(total) || 0);
  const totalPages = Math.max(1, Math.ceil(count / size));
  const wanted = Math.floor(page) || 1;
  const current = Math.min(Math.max(1, wanted), totalPages);
  const start = (current - 1) * size;
  const end = Math.min(start + size, count);
  return { page: current, totalPages, start, end };
}

/** Scrolls to a message already on screen and lights it up for a moment. Returns false when it is not on screen. */
export function jumpToMessage(domId: string): boolean {
  const target = document.getElementById(domId);
  if (!target) return false;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
  target.classList.add("rounded-2xl", "bg-amber-100/70");
  window.setTimeout(() => target.classList.remove("rounded-2xl", "bg-amber-100/70"), 1_800);
  return true;
}

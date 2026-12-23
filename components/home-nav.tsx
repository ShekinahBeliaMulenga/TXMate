"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import InstallAppPrompt from "@/components/install-app-prompt";

/** Section ids on the home page. Each link scrolls to the section with the same id. */
const LINKS = [
  { id: "top", label: "Home" },
  { id: "solution", label: "About" },
  { id: "subjects", label: "Courses" },
  { id: "how-it-works", label: "How it works" },
  { id: "become-a-mate", label: "Become an Academic Mate" },
] as const;

type SectionId = (typeof LINKS)[number]["id"];

/** Sections with no link of their own count towards the link for the part of the page they belong to. */
const BELONGS_TO: Record<string, SectionId> = { problem: "top" };
const WATCHED = ["top", "problem", ...LINKS.slice(1).map((l) => l.id)];

const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40";

/** Highlights the link for the section the reader is in, by watching which section crosses the middle of the screen. */
function useActiveSection(): SectionId {
  const [active, setActive] = useState<SectionId>("top");
  useEffect(() => {
    const elements = WATCHED.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0 || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          setActive(BELONGS_TO[entry.target.id] ?? (entry.target.id as SectionId));
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    elements.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return active;
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
    </svg>
  );
}

/**
 * The home page header: logo, section links, install button and sign-in actions. Below the `md` breakpoint the links
 * and Log in move into a menu opened by the hamburger button. Get started stays visible at every width.
 */
export default function HomeNav() {
  const [open, setOpen] = useState(false);
  const active = useActiveSection();
  const headerRef = useRef<HTMLElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);

  // While the menu is open: Escape closes it (focus returns to the button) and so does a tap outside the header.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    const onPointer = (e: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  // Widening the window past the breakpoint shows the full links, so a menu left open would be stale.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => { if (mq.matches) setOpen(false); };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <header ref={headerRef} className="sticky top-0 z-30 border-b border-[#efe8e1]/80 bg-[#f9f8f6]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <Link href="/" className={`rounded font-display text-[1.65rem] font-normal leading-none ${FOCUS}`}>TX<span className="text-[#7d1f2a]">Mate</span></Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              aria-current={active === l.id ? "location" : undefined}
              className={`relative rounded-full px-3 py-2 text-sm font-semibold transition-colors lg:px-3.5 ${FOCUS} ${active === l.id ? "text-[#7d1f2a]" : "text-[#6d6260] hover:text-[#282321]"}`}
            >
              {l.label}
              <span aria-hidden="true" className={`absolute inset-x-3.5 -bottom-px h-0.5 rounded-full bg-[#e0a82e] transition-opacity ${active === l.id ? "opacity-100" : "opacity-0"}`} />
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1 text-sm font-semibold sm:gap-2">
          <InstallAppPrompt variant="button" />
          <Link href="/login" className={`hidden rounded-full border border-[#7d1f2a]/25 px-4 py-2 text-[#7d1f2a] transition hover:bg-[#7d1f2a]/5 md:inline-block ${FOCUS}`}>Log in</Link>
          <Link href="/register" className={`rounded-full bg-[#7d1f2a] px-4 py-2 text-white shadow-sm transition hover:bg-[#681923] sm:px-5 ${FOCUS}`}>Get started</Link>
          <button
            ref={buttonRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="home-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className={`flex h-10 w-10 items-center justify-center rounded-full text-[#282321] transition hover:bg-[#7d1f2a]/5 md:hidden ${FOCUS}`}
          >
            <MenuIcon open={open} />
          </button>
        </div>
      </div>

      {/* Mobile menu. It floats over the page below the bar instead of pushing the page down: a tall header would shift
          every section when the menu closes after a tap, and the link would land in the wrong place.
          `inert` keeps its links out of the tab order and away from screen readers while it is closed. */}
      <div id="home-menu" inert={!open} className={`absolute inset-x-0 top-full grid bg-[#f9f8f6] shadow-lg shadow-black/5 transition-[grid-template-rows] duration-200 md:hidden ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          <nav aria-label="Menu" className="border-t border-[#efe8e1] px-5 pb-5 pt-2">
            <ul>
              {LINKS.map((l) => (
                <li key={l.id}>
                  <a
                    href={`#${l.id}`}
                    onClick={close}
                    aria-current={active === l.id ? "location" : undefined}
                    className={`flex min-h-12 items-center border-b border-[#f1ebe5] text-base font-semibold ${FOCUS} ${active === l.id ? "text-[#7d1f2a]" : "text-[#282321]"}`}
                  >
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
            <Link href="/login" onClick={close} className={`mt-4 flex min-h-12 items-center justify-center rounded-full border border-[#7d1f2a]/25 text-base font-semibold text-[#7d1f2a] ${FOCUS}`}>Log in</Link>
          </nav>
        </div>
      </div>
    </header>
  );
}

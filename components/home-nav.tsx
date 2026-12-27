"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import InstallAppPrompt from "@/components/install-app-prompt";

/** The public pages. Each link opens its own page, and the link for the page you are on is marked. */
export const SITE_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/courses", label: "Courses" },
  { href: "/sessions", label: "Sessions" },
  { href: "/become-an-academic-mate", label: "Become a Mate" },
  { href: "/contact", label: "Contact" },
] as const;

const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40";

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
    </svg>
  );
}

/**
 * The public site header: logo, page links, install button and sign-in actions. Below the `md` breakpoint the links
 * and Log in move into a menu opened by the hamburger button. Get started stays visible at every width.
 */
export default function HomeNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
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
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = () => { if (mq.matches) setOpen(false); };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <header ref={headerRef} className="sticky top-0 z-30 border-b border-[#e4d0bb]/70 bg-[#f5efe4]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <Link href="/" onClick={close} className={`inline-flex items-center gap-2 rounded font-display text-[1.65rem] font-normal leading-none ${FOCUS}`}><Image src="/icons/logo-mark.png" alt="" width={36} height={31} className="h-8 w-auto" priority /><span>TX<span className="text-[#7d1f2a]">Mate</span></span></Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {SITE_LINKS.map((l) => {
            const current = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={current ? "page" : undefined}
                className={`rounded-full px-3 py-2 text-sm font-semibold transition-colors lg:px-3.5 ${FOCUS} ${current ? "bg-[#7d1f2a]/8 text-[#7d1f2a]" : "text-[#6d6260] hover:text-[#282321]"}`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 text-sm font-semibold sm:gap-2">
          <InstallAppPrompt variant="button" />
          <Link href="/login" className={`hidden rounded-full border border-[#7d1f2a]/25 px-4 py-2 text-[#7d1f2a] transition hover:bg-[#7d1f2a]/5 lg:inline-block ${FOCUS}`}>Log in</Link>
          <Link href="/register" className={`rounded-full bg-[#7d1f2a] px-4 py-2 text-white shadow-sm transition hover:bg-[#681923] sm:px-5 ${FOCUS}`}>Get started</Link>
          <button
            ref={buttonRef}
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="home-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            className={`flex h-10 w-10 items-center justify-center rounded-full text-[#282321] transition hover:bg-[#7d1f2a]/5 lg:hidden ${FOCUS}`}
          >
            <MenuIcon open={open} />
          </button>
        </div>
      </div>

      {/* Mobile menu. It floats over the page below the bar instead of pushing the page down: a tall header would shift
          every section when the menu closes after a tap, and the link would land in the wrong place.
          `inert` keeps its links out of the tab order and away from screen readers while it is closed. */}
      <div id="home-menu" inert={!open} className={`absolute inset-x-0 top-full grid bg-[#f5efe4] shadow-lg shadow-black/5 transition-[grid-template-rows] duration-200 lg:hidden ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
        <div className="overflow-hidden">
          <nav aria-label="Menu" className="border-t border-[#e4d0bb]/70 px-5 pb-5 pt-2">
            <ul>
              {SITE_LINKS.map((l) => {
                const current = pathname === l.href;
                return (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      onClick={close}
                      aria-current={current ? "page" : undefined}
                      className={`flex min-h-12 items-center border-b border-[#e4d0bb]/70 text-base font-semibold ${FOCUS} ${current ? "text-[#7d1f2a]" : "text-[#282321]"}`}
                    >
                      {l.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Link href="/login" onClick={close} className={`mt-4 flex min-h-12 items-center justify-center rounded-full border border-[#7d1f2a]/25 text-base font-semibold text-[#7d1f2a] ${FOCUS}`}>Log in</Link>
          </nav>
        </div>
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import InstallAppPrompt from "@/components/install-app-prompt";
import { ICON } from "@/components/home/blocks";

/** The public pages. Each link opens its own page, and the link for the page you are on is marked. */
export const SITE_LINKS = [
  { href: "/", label: "Home", icon: null },
  { href: "/about", label: "About", icon: "about" },
  { href: "/sessions", label: "Sessions", icon: "sessions" },
  { href: "/become-an-academic-mate", label: "Become a Mate", icon: "mate" },
  { href: "/contact", label: "Contact", icon: "email" },
] as const;

const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40";

function NavIcon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/**
 * The public site header. On a wide screen it shows the page links as words, with Log in and Get started. On a phone
 * the same pages are icons beside the name, so the bar stays one row and nothing hides behind a menu button.
 */
export default function HomeNav() {
  const pathname = usePathname();
  const iconLinks = SITE_LINKS.filter((l) => l.icon);

  return (
    <header className="sticky top-0 z-30 border-b border-[#e4d0bb]/70 bg-[#f5efe4]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-5 lg:py-3">
        <Link href="/" className={`rounded px-1 font-display text-[1.65rem] font-normal leading-none ${FOCUS}`}>TX<span className="text-[#7d1f2a]">Mate</span></Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {SITE_LINKS.map((l) => {
            const current = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={current ? "page" : undefined}
                className={`rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${FOCUS} ${current ? "bg-[#7d1f2a]/8 text-[#7d1f2a]" : "text-[#6d6260] hover:text-[#282321]"}`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 text-sm font-semibold lg:flex">
          <InstallAppPrompt variant="button" />
          <Link href="/login" className={`rounded-full border border-[#7d1f2a]/25 px-4 py-2 text-[#7d1f2a] transition hover:bg-[#7d1f2a]/5 ${FOCUS}`}>Log in</Link>
          <Link href="/register" className={`rounded-full bg-[#7d1f2a] px-5 py-2 text-white shadow-sm transition hover:bg-[#681923] ${FOCUS}`}>Get started</Link>
        </div>

        <nav aria-label="Main" className="flex items-center lg:hidden">
          <ul className="flex items-center">
            {iconLinks.map((l) => {
              const current = pathname === l.href;
              return (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-label={l.label}
                    title={l.label}
                    aria-current={current ? "page" : undefined}
                    className={`flex h-10 w-10 items-center justify-center rounded-full transition-colors ${FOCUS} ${current ? "bg-[#7d1f2a]/10 text-[#7d1f2a]" : "text-[#4b423e] active:bg-[#7d1f2a]/5"}`}
                  >
                    <NavIcon d={ICON[l.icon as keyof typeof ICON]} />
                  </Link>
                </li>
              );
            })}
            <li>
              <Link
                href="/login"
                aria-label="Log in"
                title="Log in"
                aria-current={pathname === "/login" ? "page" : undefined}
                className={`ml-1 flex h-10 w-10 items-center justify-center rounded-full bg-[#7d1f2a] text-white ${FOCUS}`}
              >
                <NavIcon d={ICON.login} />
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}

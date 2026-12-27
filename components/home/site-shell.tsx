"use client";

import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import HomeNav from "@/components/home-nav";
import { STYLES, TXDT_URL } from "@/components/home/blocks";

const FOOTER_LINKS = [
  { href: "/about", label: "About" },
  { href: "/courses", label: "Courses" },
  { href: "/sessions", label: "Sessions" },
  { href: "/contact", label: "Contact" },
  { href: "/terms", label: "Terms" },
] as const;

/** The frame every public page shares: the header, a cream page, and a short footer. */
export default function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen overflow-x-hidden bg-[#f5efe4] text-[#282321]">
      <style>{STYLES}</style>
      <HomeNav />
      <main>{children}</main>
      <footer className="border-t border-[#e4d0bb]">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 md:flex-row md:items-center md:justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5 font-display text-[1.6rem] font-normal leading-none text-[#282321]">
            <Image src="/icons/logo-mark.png" alt="" width={32} height={32} className="h-8 w-8" />
            <span>TX<span className="text-[#7d1f2a]">Mate</span></span>
          </Link>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-[#5c4a3d]">
              {FOOTER_LINKS.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="rounded transition hover:text-[#7d1f2a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="border-t border-[#e4d0bb]">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-5 py-4 text-xs text-[#6d6260]">
            <span suppressHydrationWarning>© {new Date().getFullYear()} TXMate</span>
            <a href={TXDT_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded font-medium text-[#5c4a3d] transition hover:text-[#7d1f2a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">
              <Image src="/icons/tx-digital-logo.png" alt="" width={86} height={160} className="h-6 w-auto" />
              A product of TX Digital Technologies
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

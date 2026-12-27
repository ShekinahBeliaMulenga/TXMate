"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import {
  BENEFITS, CodeWindow, FEATURES, GapChart, GroupChat, HOME_MATE, ICON, Journey, Ledger, LiveMateCard, MAKER_LINKS,
  NormalCurve, Network, OFFERED, Reveal, Tick, TXDT_URL, stroke,
} from "@/components/home/blocks";

const PRIMARY = "inline-flex items-center rounded-full bg-[#7d1f2a] px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#7d1f2a]/20 transition hover:-translate-y-0.5 hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f5efe4]";
const TEXT_LINK = "rounded-full px-4 py-3 text-sm font-semibold text-[#7d1f2a] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40";
const PANEL = "rounded-2xl bg-white p-5 shadow-[0_24px_50px_-34px_rgba(125,31,42,0.4)] ring-1 ring-[#e4d0bb] sm:p-6";
const H2 = "font-heading text-3xl font-bold leading-[1.15] tracking-[-0.02em] text-[#282321] sm:text-4xl";
const BODY = "space-y-4 text-base leading-7 text-[#5c4a3d]";

/** The top of every page: a heading, one short paragraph and an optional action. Every page starts the same way. */
function PageHeader({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <header className="border-b border-[#e4d0bb] bg-[radial-gradient(50%_120%_at_85%_0%,rgba(228,208,187,0.55),transparent_70%)]">
      <div className="mx-auto max-w-6xl px-5 pb-12 pt-14 lg:pb-14 lg:pt-20">
        <h1 className="max-w-3xl font-heading text-4xl font-extrabold leading-[1.1] tracking-[-0.025em] text-[#282321] sm:text-5xl">{title}</h1>
        <div className="mt-5 max-w-2xl text-base leading-7 text-[#5c4a3d] sm:text-lg sm:leading-8">{children}</div>
        {action ? <div className="mt-8">{action}</div> : null}
      </div>
    </header>
  );
}

/** One band of a page. Alternate bands sit on a lighter cream so a long page reads in clear parts. */
function Band({ children, tint = false }: { children: ReactNode; tint?: boolean }) {
  return (
    <section className={tint ? "border-y border-[#e4d0bb] bg-[#faf6ee]" : ""}>
      <div className="mx-auto max-w-6xl px-5 py-16 lg:py-20">{children}</div>
    </section>
  );
}

function ClosingCta({ title, button, href = "/register" }: { title: string; button: string; href?: string }) {
  return (
    <section className="border-t border-[#e4d0bb]">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-14 sm:flex-row sm:items-center">
        <p className="max-w-xl font-heading text-2xl font-bold leading-snug tracking-[-0.01em] text-[#282321]">{title}</p>
        <Link href={href} className={PRIMARY}>{button}</Link>
      </div>
    </section>
  );
}

/* ---------- Home ---------- */

const EXPLORE = [
  ["/about", "about", "About", "Why questions go unanswered, and what TXMate changes."],
  ["/courses", "courses", "Courses", "The kind of help available, from programming to accounting."],
  ["/sessions", "sessions", "Sessions", "From finding an Academic Mate to your attendance record."],
  ["/become-an-academic-mate", "mate", "Become an Academic Mate", "Completed a course? Help others with it and earn."],
  ["/contact", "email", "Contact", "Reach the developer by email, WhatsApp or LinkedIn."],
] as const;

/** The same pages as icons, for phones, where the menu is hidden behind a button. */
const SHORTCUTS = [
  ["/about", "about", "About"],
  ["/courses", "courses", "Courses"],
  ["/sessions", "sessions", "Sessions"],
  ["/become-an-academic-mate", "mate", "Become a Mate"],
  ["/contact", "email", "Contact"],
] as const;

export function HomeView() {
  return (
    <>
      <nav aria-label="Pages" className="border-b border-[#e4d0bb] lg:hidden">
        <ul className="mx-auto grid max-w-6xl grid-cols-5 gap-1 px-3 py-3">
          {SHORTCUTS.map(([href, icon, label]) => (
            <li key={href}>
              <Link href={href} className="group flex flex-col items-center gap-1.5 rounded-xl px-1 py-1.5 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">
                <span aria-hidden="true" className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#7d1f2a] ring-1 ring-[#e4d0bb] transition group-active:scale-95">
                  <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" {...stroke}><path d={ICON[icon]} /></svg>
                </span>
                <span className="text-[11px] font-semibold leading-tight text-[#282321]">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <section className="border-b border-[#e4d0bb] bg-[radial-gradient(60%_80%_at_80%_40%,rgba(228,208,187,0.65),transparent_70%)]">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-14 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14 lg:pb-20 lg:pt-20">
          <div>
            <h1 className="font-heading text-4xl font-extrabold leading-[1.1] tracking-[-0.025em] text-[#282321] sm:text-5xl lg:text-[2.9rem]">
              You don&rsquo;t have to figure out every course on your own.
            </h1>
            <div className={`mt-6 max-w-xl text-base sm:text-lg sm:leading-8 ${BODY}`}>
              <p>University can be challenging, especially when difficult concepts, demanding assignments and approaching assessments start piling up. Sometimes, all you need is someone who has already been through the course to help you understand it.</p>
              <p>TXMate connects you with verified Academic Mates who have successfully completed the courses you&apos;re currently taking, giving you access to relevant academic support from students who understand what those courses demand.</p>
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/register" className={PRIMARY}>Find My Academic Mate</Link>
              <Link href="/sessions" className={TEXT_LINK}>See a session</Link>
            </div>
          </div>
          <Reveal delay={120}>
            <div className="mx-auto w-full max-w-[30rem] lg:[zoom:1.15]"><LiveMateCard mate={HOME_MATE} /></div>
          </Reveal>
        </div>
      </section>

      <div className="hidden lg:block"><Band>
        <h2 className={H2}>Find your way around</h2>
        <ul className="mt-8 divide-y divide-[#e4d0bb] border-y border-[#e4d0bb]">
          {EXPLORE.map(([href, icon, label, text]) => (
            <li key={href}>
              <Link href={href} className="group flex items-center gap-4 py-5 focus:outline-none focus-visible:bg-white/60">
                <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#7d1f2a] ring-1 ring-[#e4d0bb]">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke}><path d={ICON[icon]} /></svg>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-lg font-bold text-[#282321] group-hover:text-[#7d1f2a]">{label}</span>
                  <span className="block text-sm text-[#6d6260]">{text}</span>
                </span>
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[#7d1f2a] transition group-hover:translate-x-0.5" {...stroke}><path d="M9 6l6 6-6 6" /></svg>
              </Link>
            </li>
          ))}
        </ul>
      </Band></div>

      <ClosingCta title="Struggling with a course? Find someone who has already completed it." button="Find an Academic Mate" />
    </>
  );
}

/* ---------- About ---------- */

export function AboutView() {
  return (
    <>
      <PageHeader title="Academic support should not depend on who notices your message.">
        <p>Most students ask for help in a class group chat and hope someone answers. TXMate gives you verified students who have already completed your course.</p>
      </PageHeader>

      <Band>
        <div className="grid items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <h2 className={H2}>Your question gets buried before anyone answers it.</h2>
            <div className={`mt-6 max-w-xl ${BODY}`}>
              <p>You open your class WhatsApp group to ask about a topic you have been struggling with. Before anyone responds, the conversation is already filled with assignment updates, lecture notes, unrelated questions and messages about other things.</p>
              <p>Your question gets pushed further up the conversation. The explanation you need never comes, and you are still trying to figure things out on your own.</p>
            </div>
          </div>
          <Reveal><GroupChat /></Reveal>
        </div>
      </Band>

      <Band tint>
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <div>
              <h2 className={H2}>One misunderstood topic can make the next one even harder.</h2>
              <div className={`mt-5 max-w-lg ${BODY}`}>
                <p>University courses are structured to build on previously taught concepts. When you struggle to understand one topic, the next topic may become even more difficult to follow.</p>
                <p>What begins as a small gap in understanding can gradually affect your confidence, preparation and performance as the semester progresses.</p>
              </div>
              <ul className="mt-8 space-y-5">
                {[
                  ["Questions go unanswered.", "Lecture time is limited, and questions posted in busy group chats can easily be overlooked."],
                  ["Finding the right person is difficult.", "You need someone who understands the course and has successfully completed it, not just someone willing to offer an explanation."],
                  ["Academic deadlines do not wait.", "Tests, assignments and examinations continue approaching, even when you are still struggling with earlier topics."],
                ].map(([t, b]) => (
                  <li key={t} className="flex gap-3.5">
                    <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rotate-45 bg-[#7d1f2a]" />
                    <p className="text-[#5c4a3d]"><b className="font-semibold text-[#282321]">{t}</b> {b}</p>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
          <Reveal delay={120}><div className={PANEL}><GapChart /></div></Reveal>
        </div>
      </Band>

      <Band>
        <div className="grid items-center gap-14 lg:grid-cols-2">
          <Reveal>
            <div>
              <h2 className={H2}>Find someone who has already completed the course.</h2>
              <div className={`mt-5 max-w-lg ${BODY}`}>
                <p>TXMate makes it easier to find verified students from your university who have successfully completed the courses you are currently taking. Unlike a general tutoring advert, every Academic Mate is verified and listed course by course.</p>
                <p>Whether you need help understanding difficult concepts, working through challenging topics or preparing for an assessment, you can connect with an Academic Mate who has relevant experience with your course.</p>
                <p>Find someone who knows the course, discuss what you need help with, arrange a session and work towards understanding it better.</p>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/register" className={PRIMARY}>Find an Academic Mate</Link>
                <Link href="/sessions" className={TEXT_LINK}>See a session</Link>
              </div>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className="mx-auto w-full max-w-[30rem] lg:[zoom:1.1]"><LiveMateCard mate={HOME_MATE} /></div>
          </Reveal>
        </div>
      </Band>
    </>
  );
}

/* ---------- Courses ---------- */

const SUBJECTS: [string, string, ReactNode][] = [
  ["Programming", "Get guidance on code, algorithms and projects.", <CodeWindow key="p" code={"def mean(xs):\n  return sum(xs) / len(xs)\n\ngrades = [72, 85, 91, 68]\nprint(mean(grades))"} output="79.0" />],
  ["Statistics", "Z-scores, the normal distribution and probability.", <NormalCurve key="s" />],
  ["Accounting", "Journals, ledgers and trial balances.", <Ledger key="a" />],
  ["Networks", "Topologies, protocols and data transmission.", <Network key="n" className="mx-auto h-44 w-full" />],
];

export function CoursesView() {
  return (
    <>
      <PageHeader title="Support across your core courses">
        <p>Find an Academic Mate with experience in the course you&apos;re currently taking. Get guidance in areas ranging from programming and statistics to accounting and computer networks.</p>
      </PageHeader>
      <Band>
        <div className="grid gap-6 md:grid-cols-2">
          {SUBJECTS.map(([title, text, visual], i) => (
            <Reveal key={title} delay={(i % 2) * 120}>
              <div className={`h-full ${PANEL}`}>
                <h2 className="font-heading text-xl font-bold tracking-[-0.01em] text-[#282321]">{title}</h2>
                <p className="mb-4 mt-1 text-sm text-[#6d6260]">{text}</p>
                {visual}
              </div>
            </Reveal>
          ))}
        </div>
      </Band>
      <ClosingCta title="Find an Academic Mate for the course you are taking." button="Find an Academic Mate" />
    </>
  );
}

/* ---------- Sessions ---------- */

export function SessionsView() {
  return (
    <>
      <PageHeader title="Sessions">
        <p>Find an approved Academic Mate for your course, explain what you need help with, and agree on a suitable learning arrangement, whether it is a one-time session or ongoing support. TXMate helps you keep track of your sessions and attendance.</p>
      </PageHeader>
      <Band><Journey /></Band>
      <Band tint>
        <h2 className={H2}>What you can count on</h2>
        <ul className="mt-10 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(([t, b], i) => (
            <li key={t}>
              <Reveal delay={i * 100}>
                <p className="flex items-center gap-2 font-semibold text-[#282321]">
                  <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full bg-[#7d1f2a]/10 text-[#7d1f2a]"><Tick /></span>
                  {t}
                </p>
                <p className="mt-1.5 text-sm leading-6 text-[#5c4a3d]">{b}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </Band>
      <ClosingCta title="Ready to find your Academic Mate?" button="Get started" />
    </>
  );
}

/* ---------- Become an Academic Mate ---------- */

export function BecomeView() {
  return (
    <>
      <PageHeader title="You've completed the course. Now help someone else understand it.">
        <p>Remember the courses you once struggled to understand? There are students taking those same courses today who could benefit from what you have learned.</p>
      </PageHeader>
      <Band>
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <div>
              <div className={`max-w-xl ${BODY}`}>
                <p>If you have successfully completed a course, you can join TXMate as an Academic Mate, list the courses you can assist with and connect with students looking for academic support.</p>
                <p>Share your knowledge, help others make academic progress and earn from the sessions you provide.</p>
              </div>
              <ul className="mt-7 space-y-3.5">
                {BENEFITS.map(([icon, text]) => (
                  <li key={text} className="flex items-center gap-3 text-sm font-medium text-[#282321]">
                    <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#7d1f2a] ring-1 ring-[#e4d0bb]">
                      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" {...stroke}><path d={icon} /></svg>
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
              <Link href="/register" className={`mt-9 ${PRIMARY}`}>Become an Academic Mate</Link>
            </div>
          </Reveal>
          <Reveal delay={120}>
            <div className={`mx-auto w-full max-w-md ${PANEL}`}>
              <p className="font-heading text-lg font-bold tracking-[-0.01em] text-[#282321]">Courses you can help with</p>
              <ul className="mt-3 divide-y divide-[#f1ebe5]">
                {OFFERED.map(([code, name, rate]) => (
                  <li key={code} className="flex items-center gap-3 py-3">
                    <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"><Tick /></span>
                    <span className="min-w-0 flex-1 text-xs leading-4 text-[#282321]">
                      <span className="rounded bg-[#f3ece7] px-1.5 py-0.5 font-semibold text-[#7d1f2a]">{code}</span>
                      <span className="mt-1 block text-[#6d6260]">{name}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-sm font-bold tabular-nums text-[#7d1f2a]">{rate}</span>
                      <span className="block text-[10px] text-[#8a7f7a]">per session</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </Band>
    </>
  );
}

/* ---------- Contact ---------- */

const REACH: { label: string; text: string; href: string; icon: keyof typeof ICON; external?: boolean }[] = [
  { label: "Email", text: "shekinahbeliamulenga@gmail.com", href: "mailto:shekinahbeliamulenga@gmail.com", icon: "email" },
  { label: "WhatsApp", text: "Send a message on WhatsApp", href: "https://wa.me/260777918434", icon: "whatsapp", external: true },
  { label: "LinkedIn", text: "Shekinah Belia Mulenga", href: "https://www.linkedin.com/in/shekinah-belia-mulenga-7873052a1", icon: "linkedin", external: true },
];

function LinkRow({ href, icon, label, text, external }: { href: string; icon: keyof typeof ICON; label: string; text?: string; external?: boolean }) {
  const inner = (
    <>
      <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-[#7d1f2a] ring-1 ring-[#e4d0bb]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" {...stroke}><path d={ICON[icon]} /></svg>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-heading text-base font-bold text-[#282321] group-hover:text-[#7d1f2a]">{label}</span>
        {text ? <span className="block truncate text-sm text-[#6d6260]">{text}</span> : null}
      </span>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-[#7d1f2a] transition group-hover:translate-x-0.5" {...stroke}><path d="M9 6l6 6-6 6" /></svg>
    </>
  );
  const cls = "group flex items-center gap-4 py-4 focus:outline-none focus-visible:bg-white/60";
  return external ? <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>{inner}</a> : <a href={href} className={cls}>{inner}</a>;
}

export function ContactView() {
  return (
    <>
      <PageHeader title="Contact">
        <p>Questions about TXMate, a problem with your account, or feedback on the app. Write to the developer directly.</p>
      </PageHeader>
      <Band>
        <div className="grid gap-14 lg:grid-cols-2">
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-[-0.01em] text-[#282321]">Get in touch</h2>
            <ul className="mt-5 divide-y divide-[#e4d0bb] border-y border-[#e4d0bb]">
              {REACH.map((l) => <li key={l.label}><LinkRow {...l} /></li>)}
            </ul>
            <p className="mt-5 text-sm text-[#6d6260]">Signed in and need help with a session? Ask Sheks inside the app first. It answers most questions straight away.</p>
          </div>
          <div>
            <h2 className="font-heading text-2xl font-bold tracking-[-0.01em] text-[#282321]">TX Digital Technologies</h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-[#5c4a3d]">TXMate is a product of TX Digital Technologies, a technology services company in Zambia.</p>
            <ul className="mt-5 divide-y divide-[#e4d0bb] border-y border-[#e4d0bb]">
              <li><LinkRow href={TXDT_URL} icon="company" label="TX Digital Technologies" text="Visit the company website" external /></li>
              {MAKER_LINKS.filter((l) => ["portfolio", "study", "code", "cv"].includes(l.icon)).map((l) => (
                <li key={l.label}><LinkRow href={l.href} icon={l.icon} label={l.label} external={l.external} /></li>
              ))}
            </ul>
          </div>
        </div>
      </Band>
    </>
  );
}

/* ---------- Terms ---------- */

const TERMS: [string, string[]][] = [
  ["Who can use TXMate", [
    "TXMate is for university students and graduates. When you sign up you give your student details and choose whether you are a current student, a student awaiting graduation or a graduate. The details you give must be true and up to date.",
    "Each person may have one account. Keep your password private. You are responsible for what happens under your account.",
  ]],
  ["What TXMate is", [
    "TXMate helps you find verified Academic Mates for the courses you take, send a request, agree a session and keep an attendance record. It is not a university, and it does not promise any grade or result.",
  ]],
  ["Academic Mates", [
    "An Academic Mate is a student or graduate who has completed a course and offers help with it. Mates are independent. They are not employees or agents of TXMate.",
    "Before a mate is listed, an administrator reviews the documents they upload. Verification confirms who the person is and that they studied the course. It does not guarantee how well they teach. Mates may list only courses they have completed.",
  ]],
  ["Sessions and fees", [
    "Sessions are agreed between you and the Academic Mate. TXMate does not take payments at the moment. Any fee shown is set by the mate and is settled directly between the two of you.",
    "Meet in a public place on campus where you can, and tell someone you trust where you will be.",
  ]],
  ["How to behave", [
    "Treat other people with respect. Do not harass anyone, pretend to be someone else, send spam or use another person's details.",
    "Use sessions to learn. Do not ask for, or provide, finished work that will be handed in as your own.",
  ]],
  ["Your information", [
    "You choose who can see your profile, student ID and phone number in your privacy settings. Verification documents are used only to check an application, and are deleted after the review.",
    "Attendance records can be checked by anyone who has the record's code, and show only what is needed to confirm that a session took place.",
  ]],
  ["Suspending or closing an account", [
    "We may limit, suspend or remove an account that breaks these terms, or that gives false details. You can stop using TXMate at any time and ask for your account to be removed using the contact details on the Contact page.",
  ]],
  ["Changes to these terms", [
    "We may update these terms as TXMate changes. The date below shows the latest version. If you keep using TXMate after a change, you accept the new terms. Questions can be sent through the Contact page.",
  ]],
];

export function TermsView() {
  return (
    <>
      <PageHeader title="Terms of use">
        <p>The rules for using TXMate, in plain language. Last updated 27 December 2026.</p>
      </PageHeader>
      <Band>
        <div className="max-w-3xl space-y-10">
          {TERMS.map(([title, paras]) => (
            <section key={title}>
              <h2 className="font-heading text-xl font-bold tracking-[-0.01em] text-[#282321]">{title}</h2>
              <div className={`mt-3 ${BODY}`}>{paras.map((t) => <p key={t}>{t}</p>)}</div>
            </section>
          ))}
        </div>
      </Band>
    </>
  );
}

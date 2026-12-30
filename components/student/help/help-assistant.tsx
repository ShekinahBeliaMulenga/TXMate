"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { PaperJetIcon } from "@/components/chat/chat-icons";
import { Avatar } from "@/components/student/session-ui";
import { replyTo, type HelpReply } from "@/lib/help/match";
import { loadMatesForCourse, loadMyBrief, type MateHit, type MyBrief } from "@/lib/help/student-data";
import { errorMessage } from "@/lib/client/api";
import { isGraduateStatus } from "@/lib/graduate-rules";
import { studentStatusLabel } from "@/lib/status-dot";
import { HELP_TOPICS, REPORT_PROBLEM_LINK, type HelpLink, type HelpTopic } from "@/lib/help/topics";
import { StatusKey } from "./status-key";
import SheksMark from "./sheks-mark";

type Course = MyBrief["courses"][number];

/** What a reply from Sheks shows. Most are a help topic; the others use the person's own profile and the list of Academic Mates. */
type BotView =
  | { type: "reply"; reply: HelpReply }
  | { type: "pick-course"; courses: Course[] }
  | { type: "no-courses" }
  | { type: "mates"; course: Course; mates: MateHit[] }
  | { type: "brief"; brief: MyBrief }
  | { type: "failed"; message: string }
  | { type: "try"; suggestions: HelpTopic[] };

type Entry = { id: number; from: "you"; text: string } | { id: number; from: "bot"; view: BotView };

/** Academic Mates listed at first, how many each "Show more" adds, and the most Sheks lists before sending people to Find a Mate. */
const MATES_FIRST = 5;
const MATES_STEP = 5;
const MATES_MAX = 10;

const STARTER_IDS = ["book-session", "group-chat", "attendance-report"];
const STARTERS = STARTER_IDS.map((id) => HELP_TOPICS.find((topic) => topic.id === id)).filter((topic): topic is HelpTopic => Boolean(topic));
const MAX_LENGTH = 200;
/** How long Sheks "types" before a reply that is already known. */
const TYPING_MS = 650;

/** Sheks's picture: a maroon graduation cap with a gold tassel. */
function SheksAvatar({ size }: { size: number }) {
  return (
    <span className="flex shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-[#e8dcd6]" style={{ width: size, height: size }}>
      <SheksMark className="h-[72%] w-[72%]" />
    </span>
  );
}

const BOT_BUBBLE = "max-w-[92%] rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-[13px] leading-5 text-[#3f3734] shadow-sm ring-1 ring-[#eee5de]";
const LINK_CLASS = "inline-flex min-h-8 items-center rounded-full border border-[#e4dbd3] bg-white px-3 text-xs font-semibold text-[#7d1f2a] transition hover:bg-[#f4eceb] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40";
const CHIP_CLASS = "inline-flex min-h-9 items-center rounded-full border border-[#e4dbd3] bg-white px-3 py-1.5 text-left text-xs font-medium text-[#3f3734] transition hover:border-[#c9b8ae] hover:bg-[#faf7f5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40";

function Links({ links, onNavigate }: { links: readonly HelpLink[]; onNavigate?: () => void }) {
  if (links.length === 0) return null;
  return (
    <div className="mt-2.5 flex flex-wrap gap-1.5">
      {links.map((link) => <Link key={link.href} href={link.href} onClick={onNavigate} className={LINK_CLASS}>{link.label}</Link>)}
    </div>
  );
}

const FIND_A_MATE_LINK: HelpLink = { label: "Open Find a Mate", href: "/student/find-academic-mate" };

/** The Academic Mates for one course: five at first, then more on request, and the full list in Find a Mate. */
function MatesView({ course, mates, onNavigate }: { course: Course; mates: MateHit[]; onNavigate?: () => void }) {
  const [shown, setShown] = useState(MATES_FIRST);
  const total = mates.length;
  const visible = mates.slice(0, Math.min(shown, MATES_MAX));
  const canShowMore = visible.length < Math.min(total, MATES_MAX);
  const seeAll: HelpLink = { label: total > visible.length ? `See all ${total} in Find a Mate` : FIND_A_MATE_LINK.label, href: `${FIND_A_MATE_LINK.href}?q=${encodeURIComponent(course.code)}` };
  return (
    <div className={BOT_BUBBLE}>
      {total === 0 ? (
        <p>No verified Academic Mate is offering <span className="font-semibold text-[#282321]">{course.code}</span> at the moment. Check again later, or search by another word in Find a Mate.</p>
      ) : (
        <>
          <p>{total === 1 ? "One Academic Mate offers" : `${total} Academic Mates offer`} <span className="font-semibold text-[#282321]">{course.code} {course.name}</span>, best rated first. Open a profile to see their details and request support.</p>
          <ul className="mt-2 divide-y divide-[#f0e9e3]">
            {visible.map((mate) => (
              <li key={mate.profileId}>
                <Link href={`/student/academic-mate/${encodeURIComponent(mate.profileId)}`} onClick={onNavigate} className="-mx-1.5 flex items-center gap-2.5 rounded-lg px-1.5 py-2 transition hover:bg-[#faf7f5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">
                  <Avatar name={mate.name} image={mate.image} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-display font-normal text-[15px] text-[#282321]">{mate.name}</span>
                    <span className="block truncate text-xs text-[#6d6260]">
                      {mate.ratingAverage !== null && mate.ratingCount > 0 ? `${mate.ratingAverage.toFixed(1)} from ${mate.ratingCount} ${mate.ratingCount === 1 ? "review" : "reviews"} · ` : "No reviews yet · "}{mate.price}
                    </span>
                    {mate.headline ? <span className="block truncate text-xs text-[#8a7d74]">{mate.headline}</span> : null}
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-[#7d1f2a]">View</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] text-[#8a7d74]">Showing {visible.length} of {total}.</p>
        </>
      )}
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {canShowMore && (
          <button type="button" onClick={() => setShown((current) => Math.min(current + MATES_STEP, MATES_MAX))} className={LINK_CLASS}>
            Show {Math.min(MATES_STEP, Math.min(total, MATES_MAX) - visible.length)} more
          </button>
        )}
        <Link href={seeAll.href} onClick={onNavigate} className={LINK_CLASS}>{total === 0 ? FIND_A_MATE_LINK.label : seeAll.label}</Link>
      </div>
    </div>
  );
}

function BotBubble({ view, onAsk, onPickCourse, onNavigate }: { view: BotView; onAsk: (topic: HelpTopic) => void; onPickCourse: (course: Course) => void; onNavigate?: () => void }) {
  if (view.type === "reply") return <BotReply reply={view.reply} onAsk={onAsk} onNavigate={onNavigate} />;
  if (view.type === "pick-course") {
    return (
      <div className="space-y-2">
        <div className={BOT_BUBBLE}>Which of your courses do you need help with? These are the courses on your profile.</div>
        <div className="flex flex-wrap gap-1.5">
          {view.courses.map((course) => (
            <button key={course.id} type="button" onClick={() => onPickCourse(course)} className={CHIP_CLASS}>
              <span className="font-semibold text-[#7d1f2a]">{course.code}</span>
              <span className="ml-1.5">{course.name}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (view.type === "no-courses") {
    return (
      <div className={BOT_BUBBLE}>
        There are no courses on your profile at the moment, so I can&apos;t tell which one you need help with. You can search for an Academic Mate by course name or code in Find a Mate.
        <Links links={[FIND_A_MATE_LINK]} onNavigate={onNavigate} />
      </div>
    );
  }
  if (view.type === "mates") return <MatesView course={view.course} mates={view.mates} onNavigate={onNavigate} />;
  if (view.type === "brief") {
    const { brief } = view;
    return (
      <div className={BOT_BUBBLE}>
        <p>You are <span className="font-semibold text-[#282321]">{brief.name}</span>, {isGraduateStatus(brief.status) ? `who has finished ${brief.programme} at ${brief.university}` : `studying ${brief.programme} at ${brief.university}, in year ${brief.yearNumber} of ${brief.durationYears}`}. Your status is {studentStatusLabel(brief.status).toLowerCase()}. This comes from your profile.</p>
        {brief.courses.length === 0 ? (
          <p className="mt-2">No courses are listed on your profile at the moment.</p>
        ) : (
          <>
            <p className="mt-2">You are taking {brief.courses.length} {brief.courses.length === 1 ? "course" : "courses"}:</p>
            <ul className="mt-1 space-y-0.5">
              {brief.courses.map((course) => <li key={course.id}><span className="font-semibold text-[#7d1f2a]">{course.code}</span> {course.name}</li>)}
            </ul>
          </>
        )}
        <Links links={[{ label: "Your profile", href: "/student/profile" }]} onNavigate={onNavigate} />
      </div>
    );
  }
  // The "try one of these" follow-up is drawn by the conversation itself, because it needs the shortcut buttons.
  if (view.type === "try") return null;
  return <div role="alert" className={BOT_BUBBLE}>{view.message}</div>;
}

function BotReply({ reply, onAsk, onNavigate }: { reply: HelpReply; onAsk: (topic: HelpTopic) => void; onNavigate?: () => void }) {
  if (reply.kind === "answer") {
    const { best, related } = reply;
    return (
      <div className="space-y-2">
        <div className={BOT_BUBBLE}>
          <p className="font-semibold text-[#282321]">{best.question}</p>
          <p className="mt-1">{best.answer}</p>
          {best.showStatusKey ? <StatusKey className="mt-2.5" /> : null}
          <Links links={best.links ?? []} onNavigate={onNavigate} />
        </div>
        {related.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] text-[#8a7d74]">Related questions</p>
            <div className="flex flex-wrap gap-1.5">
              {related.map((topic) => <button key={topic.id} type="button" onClick={() => onAsk(topic)} className={CHIP_CLASS}>{topic.question}</button>)}
            </div>
          </div>
        )}
      </div>
    );
  }
  if (reply.kind === "greeting") return <div className={BOT_BUBBLE}>Hey, I&apos;m Sheks. Ask me how something works in TXMate, or choose a question below.</div>;
  if (reply.kind === "how-are-you") return <div className={BOT_BUBBLE}>I&apos;m well, thank you. What can I help you with?</div>;
  if (reply.kind === "thanks") return <div className={BOT_BUBBLE}>You&apos;re welcome. Ask again whenever you need to.</div>;
  if (reply.kind === "ack") return <div className={BOT_BUBBLE}>Good. Is there anything else you would like to know?</div>;
  if (reply.kind === "bye") return <div className={BOT_BUBBLE}>Goodbye. I&apos;m here whenever you need me.</div>;
  if (reply.kind === "about") {
    return (
      <div className={BOT_BUBBLE}>
        I&apos;m Sheks, TXMate&apos;s assistant. I&apos;m a program, not a person, and I answer from TXMate&apos;s own help topics. I can explain how booking, chats, reports and your profile work, show the courses on your profile, and find Academic Mates for them. For anything else, you can report a problem and the TXMate team will reply.
        <Links links={[REPORT_PROBLEM_LINK]} onNavigate={onNavigate} />
      </div>
    );
  }
  if (reply.kind === "human") {
    return (
      <div className={BOT_BUBBLE}>
        I can only answer questions about how TXMate works. If something is not working, or you need a person, report it and the TXMate team will reply to you.
        <Links links={[REPORT_PROBLEM_LINK]} onNavigate={onNavigate} />
      </div>
    );
  }
  if (reply.kind === "none") {
    return (
      <div className="space-y-2">
        <div className={BOT_BUBBLE}>
          I&apos;m not sure I understood that. You can ask in different words. If it is something else, report a problem and the TXMate team will help.
          <Links links={[REPORT_PROBLEM_LINK]} onNavigate={onNavigate} />
        </div>
      </div>
    );
  }
  return null;
}

/**
 * The help assistant. It answers from the help topics only (see lib/help/topics.ts), so it is instant, free to run and
 * never invents an answer. The assistant is called Sheks. The conversation lives in this component: closing it starts a fresh one.
 */
export default function HelpAssistant({ onNavigate, className = "" }: { onNavigate?: () => void; className?: string }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const briefRef = useRef<MyBrief | null>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [entries, busy, typing]);

  useEffect(() => () => { if (typingTimer.current) clearTimeout(typingTimer.current); }, []);

  /** Shows Sheks typing for a moment before an answer that is already known, so replies arrive like a conversation. */
  function respond(run: () => void) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      run();
      return;
    }
    setTyping(true);
    typingTimer.current = setTimeout(() => {
      setTyping(false);
      run();
    }, TYPING_MS);
  }

  /**
   * Adds entries to the conversation. Sheks follows up with "Try one of these" only when it did not understand the
   * question. A follow-up is dropped as soon as the person asks something else, so the chat never fills with repeats.
   */
  const push = (...added: ({ from: "you"; text: string } | { from: "bot"; view: BotView })[]) =>
    setEntries((current) => {
      const withIds = added.map((entry) => ({ ...entry, id: nextId.current++ }) as Entry);
      const last = added[added.length - 1];
      const notUnderstood = last?.from === "bot" && last.view.type === "reply" && last.view.reply.kind === "none" ? last.view.reply.suggestions : null;
      const dropOld = notUnderstood !== null || added.some((entry) => entry.from === "you");
      const kept = dropOld ? current.filter((entry) => !(entry.from === "bot" && entry.view.type === "try")) : current;
      return [...kept, ...withIds, ...(notUnderstood ? [{ id: nextId.current++, from: "bot", view: { type: "try", suggestions: notUnderstood } } as Entry] : [])];
    });

  /** The person's own details, loaded the first time they are needed. */
  async function getBrief(): Promise<MyBrief> {
    if (!briefRef.current) briefRef.current = await loadMyBrief();
    return briefRef.current;
  }

  async function startFindMate() {
    setBusy(true);
    try {
      const brief = await getBrief();
      push({ from: "bot", view: brief.courses.length === 0 ? { type: "no-courses" } : { type: "pick-course", courses: brief.courses } });
    } catch (cause) {
      push({ from: "bot", view: { type: "failed", message: errorMessage(cause, "I couldn't load your courses. Try again in a moment.") } });
    } finally {
      setBusy(false);
    }
  }

  async function showBrief() {
    setBusy(true);
    try {
      push({ from: "bot", view: { type: "brief", brief: await getBrief() } });
    } catch (cause) {
      push({ from: "bot", view: { type: "failed", message: errorMessage(cause, "I couldn't load your details. Try again in a moment.") } });
    } finally {
      setBusy(false);
    }
  }

  async function chooseCourse(course: Course) {
    if (busy) return;
    push({ from: "you", text: `${course.code} ${course.name}` });
    setBusy(true);
    try {
      const all = await loadMatesForCourse(course.id);
      push({ from: "bot", view: { type: "mates", course, mates: all } });
    } catch (cause) {
      push({ from: "bot", view: { type: "failed", message: errorMessage(cause, "I couldn't load Academic Mates. Try again in a moment.") } });
    } finally {
      setBusy(false);
    }
  }

  function ask(message: string) {
    const clean = message.trim().slice(0, MAX_LENGTH);
    if (!clean || busy || typing) return;
    const reply = replyTo(clean);
    push({ from: "you", text: clean });
    if (reply.kind === "find-mate") void startFindMate();
    else if (reply.kind === "my-info") void showBrief();
    else respond(() => push({ from: "bot", view: { type: "reply", reply } }));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    ask(text);
    setText("");
  }

  /** A suggested question has a known answer, so it is shown directly instead of being matched again. */
  function askTopic(topic: HelpTopic) {
    if (busy || typing) return;
    push({ from: "you", text: topic.question });
    respond(() => push({ from: "bot", view: { type: "reply", reply: { kind: "answer", best: topic, related: [] } } }));
  }

  /** The things people ask most. Shown at the start, and kept within reach after every reply so nobody is left at a dead end. */
  const locked = busy || typing;
  const chipStyle = (index: number) => ({ "--i": index }) as CSSProperties;
  const quickChips = (extra: string) => (
    <>
      <button type="button" disabled={locked} style={chipStyle(0)} onClick={() => ask("Find me a mate")} className={`tx-sheks-chip ${CHIP_CLASS} ${extra} border-[#d9bcb8] font-semibold text-[#7d1f2a] disabled:opacity-50`}>Find me a mate</button>
      <button type="button" disabled={locked} style={chipStyle(1)} onClick={() => ask("What are my courses?")} className={`tx-sheks-chip ${CHIP_CLASS} ${extra} border-[#d9bcb8] font-semibold text-[#7d1f2a] disabled:opacity-50`}>My courses</button>
      {STARTERS.map((topic, index) => <button key={topic.id} type="button" disabled={locked} style={chipStyle(index + 2)} onClick={() => askTopic(topic)} className={`tx-sheks-chip ${CHIP_CLASS} ${extra} disabled:opacity-50`}>{topic.question}</button>)}
    </>
  );

  return (
    <div className={`flex min-h-0 flex-col bg-[#f9f8f6] ${className}`}>
      <div className="flex shrink-0 items-center gap-2.5 border-b border-[#e8e0d9] bg-white px-4 py-2.5 pr-14">
        <SheksAvatar size={36} />
        <div className="min-w-0">
          <p className="font-display font-normal text-xl leading-tight text-[#282321]">Sheks</p>
          <p className="text-[11px] leading-tight text-[#8a7d74]">TXMate&apos;s assistant</p>
        </div>
      </div>
      <div ref={scrollRef} role="log" aria-live="polite" aria-label="Conversation with Sheks" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3.5 py-4">
        <div className="tx-sheks-in flex items-start gap-2">
          <SheksAvatar size={28} />
          <div className={BOT_BUBBLE}>Hey, I&apos;m Sheks, TXMate&apos;s assistant. I&apos;m here to help you with booking sessions, chats, reports, your profile and anything else about using TXMate. What would you like to know?</div>
        </div>
        {entries.length === 0 && <div className="flex flex-wrap gap-1.5">{quickChips("")}</div>}
        {entries.map((entry) => entry.from === "you" ? (
          <div key={entry.id} className="tx-sheks-you flex justify-end">
            <p className="max-w-[85%] break-words rounded-2xl rounded-br-md bg-[#7d1f2a] px-3.5 py-2 text-[13px] leading-5 text-white">{entry.text}</p>
          </div>
        ) : entry.view.type === "try" ? (
          <div key={entry.id} className="tx-sheks-in ml-9 space-y-2">
            <p className={`${BOT_BUBBLE} w-fit`}>Try one of these.</p>
            <div className="flex flex-wrap gap-1.5">
              {entry.view.suggestions.length > 0
                ? entry.view.suggestions.map((topic, index) => <button key={topic.id} type="button" disabled={locked} style={chipStyle(index)} onClick={() => askTopic(topic)} className={`tx-sheks-chip ${CHIP_CLASS} disabled:opacity-50`}>{topic.question}</button>)
                : quickChips("")}
            </div>
          </div>
        ) : (
          <div key={entry.id} className="tx-sheks-in flex items-start gap-2">
            <SheksAvatar size={28} />
            <div className="min-w-0 flex-1"><BotBubble view={entry.view} onAsk={askTopic} onPickCourse={(course) => void chooseCourse(course)} onNavigate={onNavigate} /></div>
          </div>
        ))}
        {locked && (
          <div className="tx-sheks-in flex items-start gap-2">
            <span className="tx-sheks-float flex"><SheksAvatar size={28} /></span>
            <p role="status" className={`${BOT_BUBBLE} flex w-fit items-center gap-1 py-3.5`}>
              <span className="sr-only">Sheks is typing</span>
              <span aria-hidden="true" className="tx-sheks-dot" />
              <span aria-hidden="true" className="tx-sheks-dot" />
              <span aria-hidden="true" className="tx-sheks-dot" />
            </p>
          </div>
        )}
      </div>
      <form onSubmit={onSubmit} className="flex shrink-0 items-center gap-2 border-t border-[#e8e0d9] bg-white px-3 py-2.5">
        <input
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={MAX_LENGTH}
          placeholder="Ask a question"
          aria-label="Ask a question"
          autoComplete="off"
          enterKeyHint="send"
          className="h-11 min-w-0 flex-1 rounded-full border border-[#e2d9d0] bg-[#faf8f6] px-4 text-base text-[#282321] outline-none placeholder:text-[#9a8f88] focus:border-[#7d1f2a] focus:ring-2 focus:ring-[#7d1f2a]/10 sm:text-sm"
        />
        <button type="submit" disabled={!text.trim() || locked} aria-label="Send question" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#7d1f2a] text-white transition hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40">
          <PaperJetIcon />
        </button>
      </form>
    </div>
  );
}

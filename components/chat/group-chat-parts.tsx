"use client";

import Link from "next/link";
import { forwardRef, useMemo, useState, type FormEvent } from "react";
import Sheet from "@/components/student/sheet";
import { Avatar } from "@/components/student/session-ui";
import { readJson } from "@/lib/client/read-json";
import { splitMentions } from "@/lib/group-chat-mentions";
import { matchScore, searchTokens } from "@/lib/search-text";
import { VENUE_MAX_LENGTH, checkVenue } from "@/lib/session-venue";
import { GroupIcon } from "./chat-icons";

export type GroupPerson = { userId: string; name: string; image: string | null; role: "ACADEMIC_MATE" | "STUDENT"; chatHref: string | null; profileHref: string | null };

const roleLabel = (person: GroupPerson, currentUserId: string) => (person.userId === currentUserId ? "You" : person.role === "ACADEMIC_MATE" ? "Academic Mate" : "Student");

const Chevron = () => <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0 text-[#b3a69d]"><path d="m9 6 6 6-6 6" /></svg>;

/** The group's picture: two people, the way messaging apps show a group. */
export function GroupAvatar({ size = 48 }: { size?: number }) {
  return (
    <span aria-hidden="true" className="flex shrink-0 items-center justify-center rounded-full bg-[#f4eceb] text-[#7d1f2a]" style={{ width: size, height: size }}>
      <GroupIcon className={size >= 44 ? "h-6 w-6" : "h-5 w-5"} />
    </span>
  );
}

function PersonRow({ person, currentUserId, note }: { person: GroupPerson; currentUserId: string; note?: string }) {
  const content = (
    <>
      <Avatar name={person.name} image={person.image} size={40} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-[#282321]">{person.name}</span>
        <span className="block truncate text-xs text-[#8a7d74]">{note ?? roleLabel(person, currentUserId)}</span>
      </span>
    </>
  );
  const rowClass = "flex min-w-0 flex-1 items-center gap-3 px-4 py-3 transition hover:bg-[#faf7f5] focus:outline-none focus-visible:bg-[#faf7f5]";
  // The name opens the person's profile and "Message" opens the one-to-one conversation, where each is allowed.
  if (person.profileHref && person.chatHref) {
    return (
      <div className="flex items-center">
        <Link href={person.profileHref} aria-label={`View ${person.name}'s profile`} className={rowClass}>{content}</Link>
        <Link href={person.chatHref} className="mr-2 inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-semibold text-[#7d1f2a] transition hover:bg-[#f4e5e2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">Message<Chevron /></Link>
      </div>
    );
  }
  if (person.profileHref || person.chatHref) {
    return (
      <Link href={(person.profileHref ?? person.chatHref) as string} aria-label={person.profileHref ? `View ${person.name}'s profile` : `Message ${person.name}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-[#faf7f5] focus:outline-none focus-visible:bg-[#faf7f5]">
        {content}
        {!person.profileHref && <span className="text-xs font-semibold text-[#7d1f2a]">Message</span>}
        <Chevron />
      </Link>
    );
  }
  return <div className="flex items-center gap-3 px-4 py-3">{content}</div>;
}

/** A group with more people than this gets a search box. */
const PEOPLE_SEARCH_MIN = 6;

/** Everyone in the chat. Each person has a way to their own conversation where one exists. */
export function PeopleSheet({ people, currentUserId, onClose }: { people: GroupPerson[]; currentUserId: string; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const tokens = searchTokens(query);
    if (tokens.length === 0) return people;
    return people
      .map((person) => ({ person, score: matchScore(person.name, tokens) }))
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((row) => row.person);
  }, [people, query]);
  return (
    <Sheet label="People in this group chat" onClose={onClose}>
      <div className="px-4 pb-2 pt-4">
        <h2 className="pr-10 font-heading font-semibold text-lg text-[#282321]">People</h2>
        <p className="mt-0.5 text-xs text-[#8a7d74]">{people.length} in this chat. Select a name to view a profile where one is available.</p>
        {people.length >= PEOPLE_SEARCH_MIN && (
          <div className="mt-3">
            <label htmlFor="people-search" className="sr-only">Search people</label>
            <input id="people-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search people" autoComplete="off" className="h-10 w-full rounded-xl border border-[#e4dbd3] bg-[#faf8f7] px-3 text-base text-[#282321] outline-none placeholder:text-[#a39a94] focus:border-[#7d1f2a] sm:text-sm" />
          </div>
        )}
      </div>
      {shown.length === 0 ? <p className="bg-white px-4 py-8 text-center text-sm text-[#756a63]">No one in this chat matches &ldquo;{query.trim()}&rdquo;.</p> : (
        <ul className="divide-y divide-[#eee5e0] bg-white">
          {shown.map((person) => <li key={person.userId}><PersonRow person={person} currentUserId={currentUserId} /></li>)}
        </ul>
      )}
    </Sheet>
  );
}

/** The Academic Mate's group settings, kept out of the chat header until needed. */
export function GroupActionsSheet({ studentsCanPost, busy, error, onToggleWriting, onReschedule, onClose }: { studentsCanPost: boolean; busy: boolean; error: string; onToggleWriting: () => void; onReschedule: () => void; onClose: () => void }) {
  return (
    <Sheet label="Group options" onClose={onClose}>
      <div className="px-4 pb-2 pt-4">
        <h2 className="pr-10 font-heading font-semibold text-lg text-[#282321]">Group options</h2>
        <p className="mt-0.5 text-xs text-[#8a7d74]">These apply to the whole group.</p>
      </div>
      <ul className="divide-y divide-[#eee5e0] bg-white">
        <li>
          <button type="button" onClick={onReschedule} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-[#faf7f5] focus:outline-none focus-visible:bg-[#faf7f5]">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-[#282321]">Reschedule group</span>
              <span className="block text-xs text-[#8a7d74]">Move the session for everyone in the group.</span>
            </span>
            <Chevron />
          </button>
        </li>
        <li>
          <button type="button" role="switch" aria-checked={studentsCanPost} disabled={busy} onClick={onToggleWriting} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-[#faf7f5] focus:outline-none focus-visible:bg-[#faf7f5] disabled:opacity-60">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-[#282321]">Students can write</span>
              <span className="block text-xs text-[#8a7d74]">{studentsCanPost ? "On. Turn off to allow only your messages." : "Off. Only you can write. Turn on to let students write."}</span>
            </span>
            <span aria-hidden="true" className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${studentsCanPost ? "bg-[#7d1f2a]" : "bg-stone-300"}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${studentsCanPost ? "left-[18px]" : "left-0.5"}`} /></span>
          </button>
        </li>
      </ul>
      {error && <p role="alert" className="bg-white px-4 pb-4 text-xs text-red-700">{error}</p>}
    </Sheet>
  );
}

/** A student suggests where the group should meet. The Academic Mate accepts or declines it. */
export function SuggestVenueSheet({ sessionId, current, onSaved, onClose }: { sessionId: string; current: string | null; onSaved: () => void | Promise<void>; onClose: () => void }) {
  const [value, setValue] = useState(current ?? "");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const checked = checkVenue(value);
    if (!checked.ok) { setProblem(checked.message); return; }
    setBusy(true); setProblem("");
    try {
      const response = await fetch(`/api/student/sessions/${encodeURIComponent(sessionId)}/venue`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "SUGGEST", location: checked.value }),
      });
      const body = await readJson(response).catch(() => ({})) as { error?: string };
      if (!response.ok) { setProblem(body.error || "We couldn't send your suggestion. Try again."); return; }
      await onSaved();
      onClose();
    } catch {
      setProblem("Couldn't reach TXMate. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet label="Suggest a venue" onClose={onClose}>
      <form onSubmit={save} className="px-4 pb-5 pt-4">
        <h2 className="pr-10 font-heading font-semibold text-lg text-[#282321]">Suggest a venue</h2>
        <p className="mt-0.5 text-xs leading-5 text-[#8a7d74]">Your Academic Mate chooses where the group meets, and is told about your suggestion.</p>
        <label htmlFor="suggest-venue" className="sr-only">Meeting place</label>
        <input id="suggest-venue" value={value} onChange={(event) => { setValue(event.target.value); setProblem(""); }} maxLength={VENUE_MAX_LENGTH} autoFocus placeholder="e.g. Library, Room 2" className="mt-3 h-11 w-full rounded-xl border border-[#d8cec5] bg-white px-3 text-base text-[#282321] outline-none placeholder:text-[#a39a94] focus:border-[#7d1f2a] sm:text-sm" />
        {problem && <p role="alert" className="mt-2 text-xs text-red-700">{problem}</p>}
        <button type="submit" disabled={busy || !value.trim()} className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#7d1f2a] px-4 text-sm font-semibold text-white transition hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 disabled:cursor-not-allowed disabled:bg-stone-300">{busy ? "Sending..." : "Send suggestion"}</button>
      </form>
    </Sheet>
  );
}

/** Who has opened the chat since a message was sent, and who has not. */
export function SeenSheet({ seen, unseen, onClose }: { seen: GroupPerson[]; unseen: GroupPerson[]; onClose: () => void }) {
  return (
    <Sheet label="Seen by" onClose={onClose}>
      <div className="px-4 pb-2 pt-4">
        <h2 className="pr-10 font-heading font-semibold text-lg text-[#282321]">Seen by</h2>
      </div>
      <div className="bg-white">
        <h3 className="border-y border-[#eee5e0] bg-[#faf7f5] px-4 py-1.5 text-xs font-semibold text-[#6d6260]">Seen ({seen.length})</h3>
        {seen.length === 0 ? <p className="px-4 py-3 text-xs text-[#8a7d74]">Nobody has opened this message yet.</p> : (
          <ul className="divide-y divide-[#eee5e0]">{seen.map((person) => <li key={person.userId}><PersonRow person={{ ...person, chatHref: null }} currentUserId="" /></li>)}</ul>
        )}
        <h3 className="border-y border-[#eee5e0] bg-[#faf7f5] px-4 py-1.5 text-xs font-semibold text-[#6d6260]">Not yet ({unseen.length})</h3>
        {unseen.length === 0 ? <p className="px-4 py-3 text-xs text-[#8a7d74]">Everyone has seen this message.</p> : (
          <ul className="divide-y divide-[#eee5e0]">{unseen.map((person) => <li key={person.userId}><PersonRow person={{ ...person, chatHref: null }} currentUserId="" /></li>)}</ul>
        )}
      </div>
    </Sheet>
  );
}

/** The "+" menu next to the composer. Extra ways to write sit here, so none of them can be tapped by accident. */
export function AttachSheet({ canAnnounce, onAnnouncement, onMention, onClose }: { canAnnounce: boolean; onAnnouncement: () => void; onMention: () => void; onClose: () => void }) {
  const option = "flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-[#faf7f5] focus:outline-none focus-visible:bg-[#faf7f5]";
  return (
    <Sheet label="Add to your message" onClose={onClose}>
      <div className="px-4 pb-2 pt-4"><h2 className="pr-10 font-heading font-bold text-xl text-[#282321]">Add to your message</h2></div>
      <ul className="divide-y divide-[#eee5e0] bg-white">
        {canAnnounce && (
          <li>
            <button type="button" onClick={onAnnouncement} className={option}>
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fbf1dc] text-[#8f4e00]">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5"><path d="m3 11 15-6v14L3 13v-2Z" /><path d="M7 14v4a2 2 0 0 0 2 2h1" /></svg>
              </span>
              <span><span className="block text-sm font-semibold text-[#282321]">Announcement</span><span className="block text-xs text-[#8a7d74]">Everyone in the group is notified, even if they have unread messages.</span></span>
            </button>
          </li>
        )}
        <li>
          <button type="button" onClick={onMention} className={option}>
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#f4eceb] text-base font-semibold text-[#7d1f2a]">@</span>
            <span><span className="block text-sm font-semibold text-[#282321]">Mention someone</span><span className="block text-xs text-[#8a7d74]">The person is notified that you mentioned them.</span></span>
          </button>
        </li>
      </ul>
    </Sheet>
  );
}

/** People matching what was typed after "@". Choosing one writes their name into the message. */
export function MentionPicker({ people, query, onPick }: { people: GroupPerson[]; query: string; onPick: (person: GroupPerson) => void }) {
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return people.filter((person) => !q || person.name.toLowerCase().includes(q)).slice(0, 12);
  }, [people, query]);
  if (matches.length === 0) return null;
  return (
    <ul role="listbox" aria-label="Mention someone" className="mb-2 max-h-56 divide-y divide-[#f0eae5] overflow-y-auto rounded-xl border border-[#e4dbd3] bg-white shadow-sm">
      {matches.map((person) => (
        <li key={person.userId} role="option" aria-selected={false}>
          <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => onPick(person)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-[#faf7f5] focus:outline-none focus-visible:bg-[#faf7f5]">
            <Avatar name={person.name} image={person.image} size={32} />
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-[#282321]">{person.name}</span>
            {person.role === "ACADEMIC_MATE" && <span className="shrink-0 text-[11px] font-semibold text-[#7d1f2a]">Academic Mate</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Sits behind the message box and repeats its text with each "@Name" highlighted, so a mention stands out
 * while it is being typed. It must match the box's font, padding and wrapping exactly; only a background colour
 * is added to a mention, never padding or weight, so the text never shifts against the real field.
 */
export const MentionBackdrop = forwardRef<HTMLDivElement, { text: string; names: string[] }>(function MentionBackdrop({ text, names }, ref) {
  const parts = useMemo(() => splitMentions(text, names), [text, names]);
  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words rounded-2xl border border-transparent px-3.5 py-2.5 text-base leading-5 text-transparent sm:text-sm">
      {parts.map((part, index) => part.mention
        ? <mark key={index} className="rounded-sm bg-[#7d1f2a]/15 text-transparent">{part.text}</mark>
        : <span key={index}>{part.text}</span>)}
      {/* A trailing newline would otherwise collapse and misalign the last line. */}
      {"\u200b"}
    </div>
  );
});

/** A message's text with each "@Name" highlighted. */
export function MentionText({ body, names, tone }: { body: string; names: string[]; tone: "own" | "other" }) {
  const parts = useMemo(() => splitMentions(body, names), [body, names]);
  return (
    <>
      {parts.map((part, index) => part.mention
        ? <span key={index} className={`rounded px-0.5 font-semibold ${tone === "own" ? "bg-white/20" : "bg-[#f4eceb] text-[#7d1f2a]"}`}>{part.text}</span>
        : <span key={index}>{part.text}</span>)}
    </>
  );
}

import { fold } from "@/lib/search-text";
import { HELP_TOPICS, type HelpTopic } from "@/lib/help/topics";

/** What the assistant does with a message. */
export type HelpReply =
  | { kind: "empty" }
  | { kind: "greeting" }
  | { kind: "how-are-you" }
  | { kind: "thanks" }
  | { kind: "ack" }
  | { kind: "bye" }
  | { kind: "about" }
  | { kind: "human" }
  | { kind: "find-mate" }
  | { kind: "my-info" }
  | { kind: "answer"; best: HelpTopic; related: HelpTopic[] }
  /** Nothing matched well. `suggestions` are the topics that share at least one word with the message, closest first. */
  | { kind: "none"; suggestions: HelpTopic[] };

const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "can", "could", "do", "does", "for", "from", "get", "how", "i", "if", "in", "is", "it", "me", "my",
  "of", "on", "or", "please", "should", "so", "the", "to", "want", "was", "what", "when", "where", "which", "who", "why", "will", "with", "would", "you", "your",
  "need", "help", "tell", "about", "there", "this", "that", "am", "im", "ive", "dont", "cant", "not",
  // Greetings and the assistant's own name carry no meaning for finding a topic: "hey sheks, how do I cancel" is about cancelling.
  "hi", "hey", "hello", "hie", "yo", "sheks", "shek", "thanks", "thank", "pls", "kindly",
]);

/** Plain suffix trimming, so "sessions", "cancelling" and "cancelled" meet "session" and "cancel". */
export function stem(word: string): string {
  let result = word;
  for (const suffix of ["ing", "ed", "es", "s"]) {
    if (result.length > suffix.length + 2 && result.endsWith(suffix)) { result = result.slice(0, -suffix.length); break; }
  }
  // "cancelling" -> "cancell" -> "cancel"
  if (result.length > 3 && result[result.length - 1] === result[result.length - 2]) result = result.slice(0, -1);
  return result;
}

const wordsOf = (text: string): string[] => fold(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const stemsOf = (text: string): string[] => wordsOf(text).map(stem);

/** The words of a message that carry meaning: no filler, stemmed, no repeats. */
export function meaningfulStems(message: string): string[] {
  return [...new Set(wordsOf(message).filter((word) => !STOP_WORDS.has(word) && word.length > 1).map(stem))];
}

type Indexed = { topic: HelpTopic; question: Set<string>; keywords: Set<string>; answer: Set<string> };

const INDEX: Indexed[] = HELP_TOPICS.map((topic) => ({
  topic,
  question: new Set(stemsOf(topic.question)),
  keywords: new Set(stemsOf(topic.keywords)),
  answer: new Set(stemsOf(topic.answer)),
}));

/** A word found in few topics says more about what the person wants than one found in most of them. */
const WEIGHT = (() => {
  const counts = new Map<string, number>();
  for (const entry of INDEX) {
    for (const word of new Set([...entry.question, ...entry.keywords, ...entry.answer])) counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return (word: string) => 1 + Math.log(INDEX.length / (counts.get(word) ?? 1));
})();

/** "Find me a mate", "I need a tutor". Questions about how to do something, and becoming a mate, go to the help topics instead. */
const FIND_MATE = /^(?:please |pls |can you |could you |kindly |i )?(?:need|want|would like|am looking|m looking|find|get|show|recommend|suggest|match|look for|looking for)\b.*\b(?:mate|mates|tutor|tutors)\b/;
const NOT_FIND_MATE = /\b(?:become|apply|verification|verify|offering|offerings|profile)\b/;
/** Questions about the person's own courses and programme. */
const MY_INFO = [
  /\b(?:my|me)\s+(?:courses?|modules?|units?|programme|program|details|info|information)\b/,
  /\b(?:what|which)\s+(?:courses?|modules?|units?)\s+(?:do|am)\s+i\b/,
  /\bwhat\s+am\s+i\s+(?:studying|taking|enrolled)\b/,
  /\bwho\s+am\s+i\b/,
];
const IS_QUESTION_OF_HOW = /^(?:how|why)\b/;

const VOCABULARY = [...new Set(INDEX.flatMap((entry) => [...entry.question, ...entry.keywords, ...entry.answer]))];

/** True when two words differ by one letter added, dropped, changed, or two letters swapped. */
export function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i += 1;
  if (i === a.length || i === b.length) return true; // one extra letter at the end
  if (a.length === b.length) {
    if (a.slice(i + 1) === b.slice(i + 1)) return true; // one letter changed
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2); // two letters swapped
  }
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1); // one letter dropped or added
}

/** Words the help topics do not contain are replaced by the closest word they do contain ("cancle" becomes "cancel"), when it is unambiguous. */
export function correctTypos(tokens: readonly string[]): string[] {
  const known = new Set(VOCABULARY);
  return tokens.map((token) => {
    if (known.has(token) || token.length < 5) return token;
    const close = VOCABULARY.filter((word) => word.length >= 4 && withinOneEdit(token, word));
    return close.length === 1 ? close[0] : token;
  });
}

const GREETING = /^(hi+|hello+|hey+|hie|good (morning|afternoon|evening)|howdy|greetings|yo|sheks)\b/;
const THANKS = /\b(thanks?|thank you|thx|cheers|appreciate|ty)\b/;
const HOW_ARE_YOU = /\bhow\s+(are|r)\s+(you|u)\b|\bhow'?s it going\b|\bhow do you do\b|\bwhat'?s up\b|\bhow have you been\b/;
const ABOUT = /\b(who|what)\s+(are|r)\s+(you|u)\b|\bwhat\s+can\s+you\s+do\b|\bwhat\s+do\s+you\s+do\b|\bintroduce\s+yourself\b|\byour\s+name\b|\bare\s+you\s+(a\s+|an\s+)?(bot|human|real|ai|person|robot)\b|\bwho\s+(made|built|created)\s+you\b/;
const ACK = /^(ok+|okay|k|kk|cool|great|nice|alright|all right|fine|got it|i see|understood|sure|perfect|awesome|good|noted|makes sense)\b/;
const BYE = /\b(bye|goodbye|see you|see ya|cya|good ?night|take care|later)\b/;
const HUMAN = /\b(human|person|someone|somebody|agent|admin|administrator|team|staff|support|complain|complaint|report|bug|broken|not working|doesnt work|does not work)\b/;

/** How well one topic answers the words of a message. Zero when none of the words appear. */
export function scoreTopic(tokens: readonly string[], entry: Indexed): number {
  let score = 0;
  for (const token of tokens) {
    const weight = WEIGHT(token);
    if (entry.question.has(token)) score += 4 * weight;
    else if (entry.keywords.has(token)) score += 3 * weight;
    else if (entry.answer.has(token)) score += 1 * weight;
  }
  return score;
}

/** Below this share of the message's words, a topic is not a real match. */
const MIN_COVERAGE = 0.5;

/**
 * Chooses a reply to a message from the help topics. It never makes anything up: it either gives a topic's own answer,
 * or says it has none and points to the team.
 */
export function replyTo(message: string): HelpReply {
  const text = fold(message).trim();
  if (!text) return { kind: "empty" };
  const tokens = correctTypos(meaningfulStems(text));

  // Small talk comes first, so that "who are you" and "how are you" are answered as such and not matched to a help topic.
  if (HOW_ARE_YOU.test(text)) return { kind: "how-are-you" };
  if (ABOUT.test(text)) return { kind: "about" };

  if (!IS_QUESTION_OF_HOW.test(text)) {
    if (FIND_MATE.test(text) && !NOT_FIND_MATE.test(text)) return { kind: "find-mate" };
    if (MY_INFO.some((pattern) => pattern.test(text))) return { kind: "my-info" };
  }

  const scored = INDEX.map((entry) => {
    const covered = tokens.filter((token) => entry.question.has(token) || entry.keywords.has(token) || entry.answer.has(token)).length;
    return { entry, score: scoreTopic(tokens, entry), covered };
  }).filter((item) => item.score > 0 && tokens.length > 0).sort((a, b) => b.score - a.score);
  const ranked = scored.filter((item) => item.covered / tokens.length >= MIN_COVERAGE);

  if (ranked.length > 0) {
    const [top, ...rest] = ranked;
    return { kind: "answer", best: top.entry.topic, related: rest.filter((item) => item.score >= top.score * 0.6).slice(0, 2).map((item) => item.entry.topic) };
  }
  if (THANKS.test(text)) return { kind: "thanks" };
  if (BYE.test(text) && tokens.length <= 2) return { kind: "bye" };
  // With the greeting and the name removed nothing is left, so "hey sheks" and "sheks" are just a hello.
  if (tokens.length === 0 && /\b(hi+|hello+|hey+|hie|yo|howdy|sheks?|good (morning|afternoon|evening))\b/.test(text)) return { kind: "greeting" };
  if (GREETING.test(text) && tokens.length <= 1) return { kind: "greeting" };
  if (ACK.test(text) && tokens.length <= 2) return { kind: "ack" };
  if (HUMAN.test(text)) return { kind: "human" };
  return { kind: "none", suggestions: scored.slice(0, 3).map((item) => item.entry.topic) };
}

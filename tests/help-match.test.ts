import { describe, expect, test } from "bun:test";
import { replyTo, stem, withinOneEdit } from "@/lib/help/match";
import { HELP_TOPICS } from "@/lib/help/topics";

const bestId = (message: string) => {
  const reply = replyTo(message);
  return reply.kind === "answer" ? reply.best.id : reply.kind;
};

describe("help assistant matching", () => {
  test("stems plurals and endings", () => {
    expect(stem("sessions")).toBe("session");
    expect(stem("cancelling")).toBe("cancel");
    expect(stem("cancelled")).toBe("cancel");
    expect(stem("book")).toBe("book");
  });

  test("every topic is found by its own question", () => {
    for (const topic of HELP_TOPICS) expect(bestId(topic.question)).toBe(topic.id);
  });

  test("finds topics from everyday wording", () => {
    expect(bestId("how can i cancel my session")).toBe("change-cancel-session");
    expect(bestId("i want to move the time")).toBe("change-cancel-session");
    expect(bestId("forgot my password")).toBe("forgot-password");
    expect(bestId("download attendance pdf")).toBe("attendance-report");
    expect(bestId("how do i swipe to reply")).toBe("reply-message");
    expect(bestId("what are the blue ticks")).toBe("read-receipts");
    expect(bestId("become a tutor")).toBe("become-mate");
    expect(bestId("who is in the group chat")).toBe("group-chat");
  });

  test("knows its own name and small talk", () => {
    expect(replyTo("sheks").kind).toBe("greeting");
    expect(replyTo("hey sheks").kind).toBe("greeting");
    expect(replyTo("Hi Sheks!").kind).toBe("greeting");
    expect(replyTo("how are you").kind).toBe("how-are-you");
    expect(replyTo("who are you").kind).toBe("about");
    expect(replyTo("what can you do").kind).toBe("about");
    expect(replyTo("are you a bot").kind).toBe("about");
    expect(replyTo("thanks sheks").kind).toBe("thanks");
    expect(replyTo("ok cool").kind).toBe("ack");
    expect(replyTo("bye").kind).toBe("bye");
  });

  test("ignores the name and greeting when a question follows", () => {
    expect(bestId("hey sheks how do i cancel a session")).toBe("change-cancel-session");
    expect(bestId("sheks, i forgot my password")).toBe("forgot-password");
  });

  test("copes with typing mistakes", () => {
    expect(bestId("how do i cancle my sesion")).toBe("change-cancel-session");
    expect(bestId("atendance report")).toBe("attendance-report");
    expect(bestId("forgot my pasword")).toBe("forgot-password");
  });

  test("withinOneEdit", () => {
    expect(withinOneEdit("cancle", "cancel")).toBe(true);
    expect(withinOneEdit("sesion", "session")).toBe(true);
    expect(withinOneEdit("session", "sessions")).toBe(true);
    expect(withinOneEdit("tutor", "mentor")).toBe(false);
  });

  test("handles greetings, thanks and requests for a person", () => {
    expect(replyTo("hello").kind).toBe("greeting");
    expect(replyTo("thank you so much").kind).toBe("thanks");
    expect(replyTo("i want to talk to a human").kind).toBe("human");
  });

  test("recognises asks for a mate and for the person's own details", () => {
    expect(replyTo("find me a mate").kind).toBe("find-mate");
    expect(replyTo("I need a tutor").kind).toBe("find-mate");
    expect(replyTo("can you recommend a tutor for me").kind).toBe("find-mate");
    expect(replyTo("what courses do I take").kind).toBe("my-info");
    expect(replyTo("show my courses").kind).toBe("my-info");
    expect(replyTo("what am I studying").kind).toBe("my-info");
  });

  test("keeps how-to questions and becoming a mate on the help topics", () => {
    expect(bestId("how do I find a mate")).toBe("book-session");
    expect(bestId("I want to become a tutor")).toBe("become-mate");
    expect(bestId("how do I change my courses")).not.toBe("my-info");
  });

  test("says when it has nothing instead of guessing", () => {
    expect(replyTo("what is the capital of france").kind).toBe("none");
    const lost = replyTo("my session payment refund");
    expect(lost.kind === "none" || lost.kind === "answer").toBe(true);
    const unrelated = replyTo("what is the capital of france");
    expect(unrelated.kind === "none" && Array.isArray(unrelated.suggestions)).toBe(true);
    expect(replyTo("   ").kind).toBe("empty");
  });

  test("topic ids are unique", () => {
    expect(new Set(HELP_TOPICS.map((topic) => topic.id)).size).toBe(HELP_TOPICS.length);
  });
});

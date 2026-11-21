import { describe, expect, it } from "bun:test";
import { BodyTooLargeError, readLimitedBody, readLimitedJson } from "@/lib/read-limited-body";

const post = (body: BodyInit, headers: Record<string, string> = {}) => new Request("http://localhost/x", { method: "POST", body, headers });

/** A body with no Content-Length, like a chunked upload. */
function chunked(parts: number, size: number) {
  let sent = 0;
  return new Request("http://localhost/x", {
    method: "POST",
    duplex: "half",
    body: new ReadableStream({ pull(controller) { if (sent++ < parts) controller.enqueue(new Uint8Array(size)); else controller.close(); } }),
  } as RequestInit);
}

describe("readLimitedBody", () => {
  it("returns a body within the limit", async () => {
    expect((await readLimitedBody(post("hello"), 10)).length).toBe(5);
  });
  it("rejects when Content-Length is over the limit", async () => {
    await expect(readLimitedBody(post("x".repeat(50)), 10)).rejects.toBeInstanceOf(BodyTooLargeError);
  });
  it("rejects a chunked body that passes the limit with no Content-Length", async () => {
    await expect(readLimitedBody(chunked(10, 100), 450)).rejects.toBeInstanceOf(BodyTooLargeError);
  });
  it("accepts a chunked body at exactly the limit", async () => {
    expect((await readLimitedBody(chunked(4, 100), 400)).length).toBe(400);
  });
  it("parses JSON, and throws on invalid JSON", async () => {
    expect(await readLimitedJson(post('{"a":1}'), 100)).toEqual({ a: 1 });
    await expect(readLimitedJson(post("not json"), 100)).rejects.toBeInstanceOf(SyntaxError);
  });
});

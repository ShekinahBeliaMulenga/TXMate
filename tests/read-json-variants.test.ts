import { describe, expect, it } from "bun:test";
import { readJsonOrError, readJsonOrNull, readJsonStrict } from "@/lib/client/read-json";

const json = (body: unknown, type = "application/json") => new Response(JSON.stringify(body), { headers: { "content-type": type } });
const html = () => new Response("<!DOCTYPE html><p>Bad gateway</p>", { status: 502, headers: { "content-type": "text/html" } });

describe("read-json variants", () => {
  it("readJsonOrNull returns the body, or null for a non-JSON reply", async () => {
    expect(await readJsonOrNull<{ a: number }>(json({ a: 1 }))).toEqual({ a: 1 });
    expect(await readJsonOrNull(html())).toBeNull();
  });

  it("readJsonOrError returns the body, or a plain error for a non-JSON reply", async () => {
    expect(await readJsonOrError<{ a?: number; error?: string }>(json({ a: 1 }))).toEqual({ a: 1 });
    expect(await readJsonOrError(html())).toEqual({ error: "The server returned an unexpected response." });
  });

  it("readJsonStrict refuses anything that does not say it is JSON, before parsing", async () => {
    expect(await readJsonStrict(json({ a: 1 }))).toEqual({ a: 1 });
    await expect(readJsonStrict(html())).rejects.toThrow("The server returned an unexpected response.");
    await expect(readJsonStrict(json({ a: 1 }, "text/plain"))).rejects.toThrow("unexpected response");
  });
});

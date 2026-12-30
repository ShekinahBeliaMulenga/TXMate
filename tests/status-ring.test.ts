import { expect, test } from "bun:test";
import { STATUS_TONES, STATUS_TONE_CLASS, STATUS_TONE_RING } from "../lib/status-dot";

test("every status has a ring in the same colour as its dot", () => {
  for (const tone of STATUS_TONES) {
    expect(STATUS_TONE_RING[tone]).toBe(STATUS_TONE_CLASS[tone].replace("bg-", "ring-"));
  }
});

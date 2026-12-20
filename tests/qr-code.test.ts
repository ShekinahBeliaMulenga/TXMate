import { describe, expect, it } from "bun:test";
import { createHash } from "node:crypto";
import { QR_MAX_VERSION, qrMatrix } from "@/lib/qr-code";

const fingerprint = (text: string) => createHash("sha256").update(qrMatrix(text).map((row) => row.map((cell) => (cell ? "1" : "0")).join("")).join("\n")).digest("hex").slice(0, 16);
const versionOf = (text: string) => (qrMatrix(text).length - 17) / 4;

describe("qr code encoder", () => {
  // These two matrices were decoded back to their text with an independent QR reader (OpenCV) when the encoder was written,
  // so a change in the output means a change in what scans. Update them only after checking the new output still decodes.
  it("keeps producing the codes that were checked against an independent reader", () => {
    expect(fingerprint("TXMate")).toBe("5a70c4cc0b614f90");
    expect(fingerprint("https://txmate.app/verify/TXM-ABCD-EFGH-JKMN")).toBe("10f9decb26a4f457");
  });

  it("picks the smallest version that fits", () => {
    expect(versionOf("TXMate")).toBe(1);
    expect(versionOf("x".repeat(14))).toBe(1);
    expect(versionOf("x".repeat(15))).toBe(2);
    expect(versionOf("x".repeat(213))).toBe(QR_MAX_VERSION);
  });

  it("is square, with the three finder patterns and the timing lines in place", () => {
    const m = qrMatrix("https://txmate.app/verify/TXM-ABCD-EFGH-JKMN");
    const size = m.length;
    expect(m.every((row) => row.length === size)).toBe(true);
    for (const [ox, oy] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
      for (let d = 0; d < 7; d += 1) {
        expect(m[oy][ox + d]).toBe(true);
        expect(m[oy + 6][ox + d]).toBe(true);
        expect(m[oy + d][ox]).toBe(true);
        expect(m[oy + d][ox + 6]).toBe(true);
      }
      expect(m[oy + 3][ox + 3]).toBe(true);
      expect(m[oy + 1][ox + 1]).toBe(false);
    }
    for (let i = 8; i < size - 8; i += 1) {
      expect(m[6][i]).toBe(i % 2 === 0);
      expect(m[i][6]).toBe(i % 2 === 0);
    }
  });

  it("gives the same code every time and different codes for different text", () => {
    expect(fingerprint("abc")).toBe(fingerprint("abc"));
    expect(fingerprint("abc")).not.toBe(fingerprint("abd"));
  });

  it("handles text beyond plain ASCII", () => {
    expect(() => qrMatrix("Zoë Ñandú ✓")).not.toThrow();
  });

  it("refuses text that is too long instead of drawing a broken code", () => {
    expect(() => qrMatrix("x".repeat(214))).toThrow("too long");
  });
});

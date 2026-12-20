import { describe, expect, it } from "bun:test";
import { CODE_ALPHABET, CODE_LENGTH, certificateTitle, certificateVerifyUrl, formatCertificateCode, generateCertificateCode, parseCertificateCode } from "@/lib/attendance-certificate";

describe("certificate codes", () => {
  it("are twelve characters from the unambiguous alphabet", () => {
    for (let i = 0; i < 200; i += 1) {
      const code = generateCertificateCode();
      expect(code).toHaveLength(CODE_LENGTH);
      for (const ch of code) expect(CODE_ALPHABET.includes(ch)).toBe(true);
    }
    for (const ch of "01OIL") expect(CODE_ALPHABET.includes(ch)).toBe(false);
  });

  it("use every position of the alphabet and ask the generator for exactly that range", () => {
    const asked: number[] = [];
    const code = generateCertificateCode((max) => { asked.push(max); return asked.length - 1; });
    expect(asked.every((max) => max === CODE_ALPHABET.length)).toBe(true);
    expect(code).toBe(CODE_ALPHABET.slice(0, CODE_LENGTH));
  });

  it("do not repeat across a large sample", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 5000; i += 1) seen.add(generateCertificateCode());
    expect(seen.size).toBe(5000);
  });

  it("print in groups and parse back from any common way of typing them", () => {
    const code = "ABCDEFGHJKMN";
    expect(formatCertificateCode(code)).toBe("TXM-ABCD-EFGH-JKMN");
    for (const typed of ["TXM-ABCD-EFGH-JKMN", "txm-abcd-efgh-jkmn", "ABCDEFGHJKMN", "abcd efgh jkmn", "  TXM ABCD EFGH JKMN  ", "TXMABCDEFGHJKMN"]) {
      expect(parseCertificateCode(typed)).toBe(code);
    }
  });

  it("reject anything that cannot be a code", () => {
    for (const bad of ["", "TXM-ABCD", "ABCDEFGHJKM", "ABCDEFGHJKMNP", "ABCD-EFGH-JKM0", "ABCDEFGHJKMI", "TXM-ABCD-EFGH-JKMN-QRST", "'; DROP TABLE x;--", "A".repeat(500)]) {
      expect(parseCertificateCode(bad)).toBeNull();
    }
    for (const notText of [null, undefined, 12345, {}, ["ABCDEFGHJKMN"]]) expect(parseCertificateCode(notText)).toBeNull();
  });

  it("build the verify link from the public address", () => {
    expect(certificateVerifyUrl("https://txmate.example.com", "ABCDEFGHJKMN")).toBe("https://txmate.example.com/verify/TXM-ABCD-EFGH-JKMN");
    expect(certificateVerifyUrl("https://txmate.example.com/", "ABCDEFGHJKMN")).toBe("https://txmate.example.com/verify/TXM-ABCD-EFGH-JKMN");
  });

  it("title the record by role", () => {
    expect(certificateTitle("STUDENT")).toBe("Student attendance record");
    expect(certificateTitle("ACADEMIC_MATE")).toBe("Academic Mate attendance record");
  });
});

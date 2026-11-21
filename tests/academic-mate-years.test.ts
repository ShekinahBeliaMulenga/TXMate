import { describe, expect, it } from "bun:test";
import { MAX_YEARS_EXPERIENCE, clampYears } from "@/lib/academic-mate-credentials";

describe("years of experience", () => {
  it("allows up to 20", () => {
    expect(MAX_YEARS_EXPERIENCE).toBe(20);
    expect(clampYears("20")).toBe("20");
    expect(clampYears("7")).toBe("7");
  });
  it("caps anything higher", () => {
    expect(clampYears("21")).toBe("20");
    expect(clampYears("99")).toBe("20");
    expect(clampYears("1000")).toBe("20");
  });
  it("keeps only whole numbers", () => {
    expect(clampYears("")).toBe("");
    expect(clampYears("-3")).toBe("3");
    expect(clampYears("1.5")).toBe("15");
    expect(clampYears("abc")).toBe("");
    expect(clampYears("007")).toBe("7");
    expect(clampYears("0")).toBe("0");
  });
});

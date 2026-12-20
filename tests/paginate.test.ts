import { describe, expect, test } from "bun:test";
import { pageWindow } from "../lib/paginate";

describe("pageWindow", () => {
  test("splits a list into pages", () => {
    expect(pageWindow(14, 1, 6)).toEqual({ page: 1, totalPages: 3, start: 0, end: 6 });
    expect(pageWindow(14, 3, 6)).toEqual({ page: 3, totalPages: 3, start: 12, end: 14 });
  });
  test("keeps an empty list on page 1", () => {
    expect(pageWindow(0, 1, 6)).toEqual({ page: 1, totalPages: 1, start: 0, end: 0 });
  });
  test("clamps a page that no longer exists", () => {
    expect(pageWindow(7, 5, 6).page).toBe(2);
    expect(pageWindow(7, 0, 6).page).toBe(1);
    expect(pageWindow(7, Number.NaN, 6).page).toBe(1);
  });
  test("treats a bad page size as 1", () => {
    expect(pageWindow(3, 1, 0).totalPages).toBe(3);
  });
});

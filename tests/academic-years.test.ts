import { beforeEach, describe, expect, mock, test } from "bun:test";
import { suggestYearName, validateYear, yearsOverlap } from "../lib/admin/academic-year-rules";
import { roleHasPermission } from "../lib/admin/permissions";

describe("academic year rules", () => {
  test("accepts a normal year and stores whole days in UTC", () => {
    const result = validateYear({ name: "  2027 ", startDate: "2027-01-11", endDate: "2027-12-10" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.name).toBe("2027");
      expect(result.value.start.toISOString()).toBe("2027-01-11T00:00:00.000Z");
      expect(result.value.end.toISOString()).toBe("2027-12-10T23:59:59.999Z");
    }
  });
  test("refuses missing names, fake dates and backwards ranges", () => {
    expect(validateYear({ name: " ", startDate: "2027-01-01", endDate: "2027-12-01" }).ok).toBe(false);
    expect(validateYear({ name: "x".repeat(41), startDate: "2027-01-01", endDate: "2027-12-01" }).ok).toBe(false);
    expect(validateYear({ name: "2027", startDate: "2027-02-30", endDate: "2027-12-01" }).ok).toBe(false);
    expect(validateYear({ name: "2027", startDate: "01/01/2027", endDate: "2027-12-01" }).ok).toBe(false);
    expect(validateYear({ name: "2027", startDate: "2027-06-01", endDate: "2027-06-01" }).ok).toBe(true);
    expect(validateYear({ name: "2027", startDate: "2027-06-02", endDate: "2027-06-01" }).ok).toBe(false);
  });
  test("a typo in the year is caught by the length limit", () => {
    expect(validateYear({ name: "2027", startDate: "2027-01-01", endDate: "2037-12-01" }).ok).toBe(false);
  });
  test("overlap is by day, and touching ends count", () => {
    const a = { start: new Date("2026-01-01T00:00:00Z"), end: new Date("2026-12-31T23:59:59.999Z") };
    expect(yearsOverlap(a, { start: new Date("2027-01-01T00:00:00Z"), end: new Date("2027-12-31T23:59:59.999Z") })).toBe(false);
    expect(yearsOverlap(a, { start: new Date("2026-12-31T00:00:00Z"), end: new Date("2027-12-31T00:00:00Z") })).toBe(true);
  });
  test("suggests a name from the dates", () => {
    expect(suggestYearName("2027-01-11", "2027-12-10")).toBe("2027");
    expect(suggestYearName("2026-09-01", "2027-06-30")).toBe("2026/2027");
    expect(suggestYearName("", "2027-06-30")).toBe("");
  });
});

describe("who may manage academic years", () => {
  test("platform and university admins can; moderators and support cannot", () => {
    expect(roleHasPermission("PLATFORM_ADMIN", "academic-years:manage")).toBe(true);
    expect(roleHasPermission("UNIVERSITY_ADMIN", "academic-years:manage")).toBe(true);
    expect(roleHasPermission("MODERATOR", "academic-years:manage")).toBe(false);
    expect(roleHasPermission("SUPPORT", "academic-years:manage")).toBe(false);
  });
});

// ------------------------------------------------------------ the service against in-memory data

type Row = { id: string; universityId: string; name: string; startDate: Date; endDate: Date; isCurrent: boolean };
let rows: Row[] = [];
let audits: { action: string; universityId: string | null }[] = [];
let nextId = 1;

/* eslint-disable @typescript-eslint/no-explicit-any -- a stand-in for the Prisma delegate */
const fits = (row: Row, where: any = {}) =>
  Object.entries(where).every(([key, value]: [string, any]) => {
    if (value && typeof value === "object" && "not" in value) return (row as any)[key] !== value.not;
    return (row as any)[key] === value;
  });
const academicYear = {
  findMany: async ({ where }: any) => rows.filter((row) => fits(row, where)),
  findUnique: async ({ where }: any) => rows.find((row) => row.id === where.id) ?? null,
  findUniqueOrThrow: async ({ where }: any) => rows.find((row) => row.id === where.id)!,
  create: async ({ data }: any) => {
    const row = { id: `y${nextId++}`, ...data } as Row;
    rows.push(row);
    return row;
  },
  update: async ({ where, data }: any) => Object.assign(rows.find((row) => row.id === where.id)!, data),
  updateMany: async ({ where, data }: any) => {
    const hit = rows.filter((row) => fits(row, where));
    hit.forEach((row) => Object.assign(row, data));
    return { count: hit.length };
  },
};
const fakeTx = {
  academicYear,
  adminAuditLog: { create: async ({ data }: any) => void audits.push({ action: data.action, universityId: data.universityId }) },
  $queryRaw: async () => [{ id: "locked" }],
};
mock.module("@/lib/prisma", () => ({ prisma: { ...fakeTx, $transaction: async (run: any) => run(fakeTx) } }));
/* eslint-enable @typescript-eslint/no-explicit-any */

const { createAcademicYear, setCurrentAcademicYear, updateAcademicYear } = await import("../lib/admin/academic-years");

const ctx = {} as never;
const platform = { adminId: "a", userId: "u", name: "A", role: "PLATFORM_ADMIN", universityIds: [], scope: { role: "PLATFORM_ADMIN", universityIds: [] } } as never;
const uniAdmin = { adminId: "b", userId: "v", name: "B", role: "UNIVERSITY_ADMIN", universityIds: ["u1"], scope: { role: "UNIVERSITY_ADMIN", universityIds: ["u1"] } } as never;
const base = { universityId: "u1", name: "2027", startDate: "2027-01-11", endDate: "2027-12-10", makeCurrent: true, context: ctx };
const currentOf = (universityId: string) => rows.filter((row) => row.universityId === universityId && row.isCurrent).map((row) => row.name);

beforeEach(() => {
  rows = [];
  audits = [];
  nextId = 1;
});

describe("creating a year", () => {
  test("a university with none gets its first current year, and the change is audited", async () => {
    const result = await createAcademicYear(uniAdmin, base);
    expect(result.ok).toBe(true);
    expect(currentOf("u1")).toEqual(["2027"]);
    expect(audits).toEqual([{ action: "ACADEMIC_YEAR_CREATED", universityId: "u1" }]);
  });
  test("making a new year current clears the old one, leaving exactly one", async () => {
    await createAcademicYear(platform, { ...base, name: "2026", startDate: "2026-01-01", endDate: "2026-12-31" });
    await createAcademicYear(platform, base);
    expect(currentOf("u1")).toEqual(["2027"]);
    expect(rows).toHaveLength(2);
  });
  test("adding without making it current leaves the current year alone", async () => {
    await createAcademicYear(platform, { ...base, name: "2026", startDate: "2026-01-01", endDate: "2026-12-31" });
    await createAcademicYear(platform, { ...base, makeCurrent: false });
    expect(currentOf("u1")).toEqual(["2026"]);
  });
  test("without a name, the year is named from its dates", async () => {
    await createAcademicYear(platform, { ...base, name: undefined });
    await createAcademicYear(platform, { ...base, name: undefined, startDate: "2027-12-20", endDate: "2028-11-30", makeCurrent: false });
    expect(rows.map((row) => row.name)).toEqual(["2027", "2027/2028"]);
  });
  test("two short years in one calendar year get a number instead of failing", async () => {
    await createAcademicYear(platform, { ...base, name: undefined, startDate: "2027-01-01", endDate: "2027-06-30" });
    const second = await createAcademicYear(platform, { ...base, name: undefined, startDate: "2027-07-01", endDate: "2027-12-31", makeCurrent: false });
    expect(second.ok).toBe(true);
    expect(rows.map((row) => row.name)).toEqual(["2027", "2027 (2)"]);
  });
  test("refuses a repeated name and overlapping dates", async () => {
    await createAcademicYear(platform, base);
    const sameName = await createAcademicYear(platform, { ...base, startDate: "2028-01-01", endDate: "2028-12-01" });
    expect(sameName.ok).toBe(false);
    const overlap = await createAcademicYear(platform, { ...base, name: "other", startDate: "2027-06-01", endDate: "2028-05-01" });
    expect(!overlap.ok && overlap.status).toBe(409);
    expect(rows).toHaveLength(1);
  });
  test("a university admin cannot touch another university", async () => {
    const result = await createAcademicYear(uniAdmin, { ...base, universityId: "u2" });
    expect(!result.ok && result.status).toBe(404);
    expect(rows).toHaveLength(0);
    expect(audits).toHaveLength(0);
  });
  test("bad dates are refused before anything is written", async () => {
    const result = await createAcademicYear(platform, { ...base, endDate: "2027-01-01" });
    expect(!result.ok && result.status).toBe(400);
    expect(rows).toHaveLength(0);
  });
});

describe("changing the current year", () => {
  test("setting current moves the flag and leaves one", async () => {
    await createAcademicYear(platform, { ...base, name: "2026", startDate: "2026-01-01", endDate: "2026-12-31" });
    await createAcademicYear(platform, { ...base, makeCurrent: false });
    const next = rows.find((row) => row.name === "2027")!;
    expect((await setCurrentAcademicYear(uniAdmin, { yearId: next.id, context: ctx })).ok).toBe(true);
    expect(currentOf("u1")).toEqual(["2027"]);
  });
  test("repairs a university that somehow has two current years", async () => {
    rows = [
      { id: "a", universityId: "u1", name: "A", startDate: new Date("2025-01-01"), endDate: new Date("2025-12-31"), isCurrent: true },
      { id: "b", universityId: "u1", name: "B", startDate: new Date("2026-01-01"), endDate: new Date("2026-12-31"), isCurrent: true },
    ];
    expect((await setCurrentAcademicYear(platform, { yearId: "b", context: ctx })).ok).toBe(true);
    expect(currentOf("u1")).toEqual(["B"]);
  });
  test("setting the year that is already current says so", async () => {
    await createAcademicYear(platform, base);
    const result = await setCurrentAcademicYear(platform, { yearId: rows[0].id, context: ctx });
    expect(!result.ok && result.status).toBe(409);
  });
  test("another university's year looks like it does not exist", async () => {
    rows = [{ id: "z", universityId: "u2", name: "Z", startDate: new Date("2026-01-01"), endDate: new Date("2026-12-31"), isCurrent: false }];
    const result = await setCurrentAcademicYear(uniAdmin, { yearId: "z", context: ctx });
    expect(!result.ok && result.status).toBe(404);
    expect(rows[0].isCurrent).toBe(false);
  });
});

describe("editing a year", () => {
  test("changes the dates and records it", async () => {
    await createAcademicYear(platform, base);
    const result = await updateAcademicYear(platform, { yearId: rows[0].id, name: "2027", startDate: "2027-01-18", endDate: "2027-12-10", context: ctx });
    expect(result.ok).toBe(true);
    expect(rows[0].startDate.toISOString()).toBe("2027-01-18T00:00:00.000Z");
    expect(audits.at(-1)?.action).toBe("ACADEMIC_YEAR_UPDATED");
  });
  test("refuses a no-op, an overlap with another year, and another university", async () => {
    await createAcademicYear(platform, { ...base, name: "2026", startDate: "2026-01-01", endDate: "2026-12-31", makeCurrent: false });
    await createAcademicYear(platform, { ...base, makeCurrent: false });
    const [first, second] = rows;
    expect((await updateAcademicYear(platform, { yearId: second.id, name: "2027", startDate: "2027-01-11", endDate: "2027-12-10", context: ctx })).ok).toBe(false);
    const overlap = await updateAcademicYear(platform, { yearId: second.id, name: "2027", startDate: "2026-12-01", endDate: "2027-12-10", context: ctx });
    expect(!overlap.ok && overlap.status).toBe(409);
    const foreign = await updateAcademicYear({ ...(uniAdmin as object), scope: { role: "UNIVERSITY_ADMIN", universityIds: ["u9"] } } as never, { yearId: first.id, name: "x", startDate: "2026-01-01", endDate: "2026-12-31", context: ctx });
    expect(!foreign.ok && foreign.status).toBe(404);
  });
});

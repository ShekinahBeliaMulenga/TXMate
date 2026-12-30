import { describe, expect, mock, test } from "bun:test";
import { roleHasPermission } from "../lib/admin/permissions";

/* eslint-disable @typescript-eslint/no-explicit-any -- a stand-in for the Prisma delegate */
let writes: string[] = [];
const programme = { id: "p1", name: "BSc Computing", code: "BSC", schoolId: "s1", universityId: "u1", years: [{ yearNumber: 1 }] };
const school = { id: "s1", name: "Science", universityId: "u1" };
const fakeTx: any = {
  programme: { findUnique: async () => programme, update: async () => void writes.push("programme.update") },
  programmeYear: { createMany: async () => void writes.push("programmeYear.createMany") },
  department: { findFirst: async () => ({ id: "d1", name: "CS" }), findUnique: async () => null, create: async () => void writes.push("department.create") },
  school: { findUnique: async () => school },
  adminAuditLog: { create: async () => void writes.push("audit") },
};
mock.module("@/lib/prisma", () => ({
  prisma: { ...fakeTx, university: { findUnique: async ({ where }: any) => ({ id: where.id, name: "Uni" }) }, $transaction: async (run: any) => run(fakeTx) },
}));
/* eslint-enable @typescript-eslint/no-explicit-any */

const { updateProgramme, createDepartment } = await import("../lib/admin/structure");
const { importAcademicStructure } = await import("../lib/admin/academic-import");
const { importCourses } = await import("../lib/admin/course-import");

const ctx = {} as never;
const admin = (role: string, universityIds: string[]) => ({ adminId: "a", userId: "u", name: "A", role, universityIds, scope: { role, universityIds } }) as never;

describe("who may manage programmes and courses", () => {
  test("platform and university admins can; moderators and support cannot", () => {
    expect(roleHasPermission("PLATFORM_ADMIN", "curriculum:manage")).toBe(true);
    expect(roleHasPermission("UNIVERSITY_ADMIN", "curriculum:manage")).toBe(true);
    expect(roleHasPermission("MODERATOR", "curriculum:manage")).toBe(false);
    expect(roleHasPermission("SUPPORT", "curriculum:manage")).toBe(false);
  });
  test("creating universities and managing admins stay with the platform admin", () => {
    expect(roleHasPermission("UNIVERSITY_ADMIN", "universities:manage")).toBe(false);
    expect(roleHasPermission("UNIVERSITY_ADMIN", "admins:manage")).toBe(false);
  });
});

describe("a university admin stays inside their own university", () => {
  test("can change a programme of their university", async () => {
    writes = [];
    const result = await updateProgramme(admin("UNIVERSITY_ADMIN", ["u1"]), { programmeId: "p1", durationYears: 3, context: ctx });
    expect(result.ok).toBe(true);
    expect(writes).toContain("programme.update");
  });
  test("cannot change a programme of another university, and nothing is written", async () => {
    writes = [];
    const result = await updateProgramme(admin("UNIVERSITY_ADMIN", ["u2"]), { programmeId: "p1", durationYears: 3, context: ctx });
    expect(!result.ok && result.status).toBe(404);
    expect(writes).toEqual([]);
  });
  test("cannot add a department to another university's school", async () => {
    writes = [];
    const result = await createDepartment(admin("UNIVERSITY_ADMIN", ["u2"]), { schoolId: "s1", code: "CS", name: "Computer Science", context: ctx });
    expect(!result.ok && result.status).toBe(404);
    expect(writes).toEqual([]);
    expect((await createDepartment(admin("UNIVERSITY_ADMIN", ["u1"]), { schoolId: "s1", code: "CS", name: "Computer Science", context: ctx })).ok).toBe(true);
  });
  test("a university admin with no universities reaches nothing", async () => {
    const result = await updateProgramme(admin("UNIVERSITY_ADMIN", []), { programmeId: "p1", durationYears: 3, context: ctx });
    expect(!result.ok && result.status).toBe(404);
  });
  test("a platform admin reaches every university", async () => {
    expect((await updateProgramme(admin("PLATFORM_ADMIN", []), { programmeId: "p1", durationYears: 3, context: ctx })).ok).toBe(true);
  });
  test("imports into another university are refused", async () => {
    const programmes = "school_code,school_name,department_code,department_name,programme_code,programme_name,level\nSCI,Science,CS,Computer Science,BSC,BSc Computing,BACHELOR\n";
    const courses = "programme_code,year_number,course_code,course_name\nBSC,1,CS101,Intro\n";
    const outsider = admin("UNIVERSITY_ADMIN", ["u2"]);
    const a = await importAcademicStructure(outsider, { universityId: "u1", csv: programmes, dryRun: true, context: ctx });
    const b = await importCourses(outsider, { universityId: "u1", csv: courses, dryRun: true, context: ctx });
    expect(!a.ok && a.status).toBe(404);
    expect(!b.ok && b.status).toBe(404);
  });
});

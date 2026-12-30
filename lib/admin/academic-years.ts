import { prisma } from "@/lib/prisma";
import { recordAudit } from "./audit";
import type { AdminContext } from "./guard";
import { canAccessUniversity } from "./permissions";
import type { RequestContext } from "./request-context";
import { dayText, suggestYearName, validateYear, yearsOverlap, type YearInput } from "./academic-year-rules";

type Fail = { ok: false; status: 400 | 404 | 409; error: string };
type Done = { ok: true; message: string };
const fail = (status: 400 | 404 | 409, error: string): Fail => ({ ok: false, status, error });

export type AcademicYearRow = { id: string; name: string; startDate: string; endDate: string; isCurrent: boolean; students: number };
export type UniversityYears = { id: string; name: string; years: AcademicYearRow[] };

/** The universities this admin may manage, each with its years (newest first). Platform admins see every university. */
export async function listAcademicYears(admin: AdminContext): Promise<UniversityYears[]> {
  const universities = await prisma.university.findMany({
    where: admin.role === "PLATFORM_ADMIN" ? {} : { id: { in: admin.universityIds } },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      academicYears: { orderBy: { startDate: "desc" }, select: { id: true, name: true, startDate: true, endDate: true, isCurrent: true, _count: { select: { studentCourses: true } } } },
    },
  });
  return universities.map((university) => ({
    id: university.id,
    name: university.name,
    years: university.academicYears.map((year) => ({ id: year.id, name: year.name, startDate: dayText(year.startDate), endDate: dayText(year.endDate), isCurrent: year.isCurrent, students: year._count.studentCourses })),
  }));
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Serialises changes per university, so two admins cannot each leave a different year marked current. */
async function lockUniversity(tx: Tx, universityId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "University" WHERE "id" = ${universityId} FOR UPDATE`;
  return rows.length > 0;
}

export async function createAcademicYear(
  admin: AdminContext,
  input: Omit<YearInput, "name"> & { name?: string; universityId: string; makeCurrent: boolean; context: RequestContext },
): Promise<Done | Fail> {
  // Without a name, the year is named from its dates (2027, or 2026/2027).
  const typedName = (input.name ?? "").trim();
  const checked = validateYear({ ...input, name: typedName || suggestYearName(input.startDate, input.endDate) });
  if (!checked.ok) return fail(400, checked.error);
  const { start, end } = checked.value;
  let name = checked.value.name;
  // Someone outside this university gets the same answer as for a university that does not exist.
  if (!canAccessUniversity(admin.scope, input.universityId)) return fail(404, "University not found.");

  return prisma.$transaction(async (tx) => {
    if (!(await lockUniversity(tx, input.universityId))) return fail(404, "University not found.");
    const existing = await tx.academicYear.findMany({ where: { universityId: input.universityId }, select: { id: true, name: true, startDate: true, endDate: true } });
    const taken = (candidate: string) => existing.some((year) => year.name.toLowerCase() === candidate.toLowerCase());
    if (taken(name)) {
      // A name the person typed is theirs to fix. A name made from the dates (two short years in one calendar year) gets a number.
      if (typedName) return fail(409, `There is already an academic year called ${name}.`);
      const base = name;
      let number = 2;
      while (taken(`${base} (${number})`)) number += 1;
      name = `${base} (${number})`;
    }
    const clash = existing.find((year) => yearsOverlap({ start, end }, { start: year.startDate, end: year.endDate }));
    if (clash) return fail(409, `These dates overlap ${clash.name} (${dayText(clash.startDate)} to ${dayText(clash.endDate)}). Change the dates or edit that year first.`);

    if (input.makeCurrent) await tx.academicYear.updateMany({ where: { universityId: input.universityId, isCurrent: true }, data: { isCurrent: false } });
    const created = await tx.academicYear.create({ data: { universityId: input.universityId, name, startDate: start, endDate: end, isCurrent: input.makeCurrent }, select: { id: true } });
    await recordAudit(tx, {
      actor: admin,
      action: "ACADEMIC_YEAR_CREATED",
      targetType: "UNIVERSITY",
      targetId: input.universityId,
      universityId: input.universityId,
      summary: `Added academic year ${name}${input.makeCurrent ? " and made it current" : ""}`,
      metadata: { yearId: created.id, start: dayText(start), end: dayText(end), current: input.makeCurrent },
      context: input.context,
    });
    return { ok: true as const, message: input.makeCurrent ? `${name} added and set as the current year.` : `${name} added.` };
  });
}

export async function updateAcademicYear(
  admin: AdminContext,
  input: YearInput & { yearId: string; context: RequestContext },
): Promise<Done | Fail> {
  const checked = validateYear(input);
  if (!checked.ok) return fail(400, checked.error);
  const { name, start, end } = checked.value;

  return prisma.$transaction(async (tx) => {
    const year = await tx.academicYear.findUnique({ where: { id: input.yearId }, select: { id: true, universityId: true } });
    if (!year || !canAccessUniversity(admin.scope, year.universityId)) return fail(404, "Academic year not found.");
    if (!(await lockUniversity(tx, year.universityId))) return fail(404, "University not found.");
    const others = await tx.academicYear.findMany({ where: { universityId: year.universityId, id: { not: year.id } }, select: { name: true, startDate: true, endDate: true } });
    if (others.some((other) => other.name.toLowerCase() === name.toLowerCase())) return fail(409, `There is already an academic year called ${name}.`);
    const clash = others.find((other) => yearsOverlap({ start, end }, { start: other.startDate, end: other.endDate }));
    if (clash) return fail(409, `These dates overlap ${clash.name} (${dayText(clash.startDate)} to ${dayText(clash.endDate)}).`);

    const before = await tx.academicYear.findUniqueOrThrow({ where: { id: year.id }, select: { name: true, startDate: true, endDate: true } });
    if (before.name === name && before.startDate.getTime() === start.getTime() && before.endDate.getTime() === end.getTime()) return fail(400, "Nothing to change.");
    await tx.academicYear.update({ where: { id: year.id }, data: { name, startDate: start, endDate: end } });
    await recordAudit(tx, {
      actor: admin,
      action: "ACADEMIC_YEAR_UPDATED",
      targetType: "UNIVERSITY",
      targetId: year.universityId,
      universityId: year.universityId,
      summary: `Changed academic year ${before.name}`,
      metadata: { yearId: year.id, from: `${before.name} ${dayText(before.startDate)} to ${dayText(before.endDate)}`, to: `${name} ${dayText(start)} to ${dayText(end)}` },
      context: input.context,
    });
    return { ok: true as const, message: "Saved." };
  });
}

/** Makes one year current and clears the flag on every other year of that university, in one step. */
export async function setCurrentAcademicYear(admin: AdminContext, input: { yearId: string; context: RequestContext }): Promise<Done | Fail> {
  return prisma.$transaction(async (tx) => {
    const year = await tx.academicYear.findUnique({ where: { id: input.yearId }, select: { id: true, name: true, universityId: true } });
    if (!year || !canAccessUniversity(admin.scope, year.universityId)) return fail(404, "Academic year not found.");
    if (!(await lockUniversity(tx, year.universityId))) return fail(404, "University not found.");
    const current = await tx.academicYear.findMany({ where: { universityId: year.universityId, isCurrent: true }, select: { id: true } });
    if (current.length === 1 && current[0].id === year.id) return fail(409, `${year.name} is already the current year.`);

    await tx.academicYear.updateMany({ where: { universityId: year.universityId, isCurrent: true, id: { not: year.id } }, data: { isCurrent: false } });
    await tx.academicYear.update({ where: { id: year.id }, data: { isCurrent: true } });
    await recordAudit(tx, {
      actor: admin,
      action: "ACADEMIC_YEAR_SET_CURRENT",
      targetType: "UNIVERSITY",
      targetId: year.universityId,
      universityId: year.universityId,
      summary: `Set ${year.name} as the current academic year`,
      metadata: { yearId: year.id },
      context: input.context,
    });
    return { ok: true as const, message: `${year.name} is now the current year.` };
  });
}

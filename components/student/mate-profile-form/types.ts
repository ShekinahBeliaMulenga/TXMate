export type ProfileVisibility = "PUBLIC" | "MEMBERS_ONLY" | "PRIVATE";

export type AcademicMate = {
  id: string; userId: string; universityId: string; studentProfileId: string | null;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  verificationStatus: "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";
  headline: string | null; bio: string | null; teachingExperience: string | null; yearsExperience: number | null;
  profileVisibility: ProfileVisibility; verifiedAt: string | null; verifiedByAdminId: string | null;
  createdAt: string; updatedAt: string;
  qualifications?: { id: string; name: string; issuer: string | null; year: number | null; credentialUrl: string | null }[];
  experiences?: { id: string; title: string; organisation: string | null; description: string | null; startYear: number | null; endYear: number | null }[];
};

/** Form rows keep every field as text; the server validates and converts them. */
export type QualificationRow = { key: string; name: string; issuer: string; year: string; credentialUrl: string };
export type ExperienceRow = { key: string; title: string; organisation: string; description: string; startYear: string; endYear: string };
export type ApiBody = { academicMate?: AcademicMate | null; error?: string };

export const MAX_ROWS = 10;
export const STEPS = ["About you", "Experience", "Qualifications", "Review & visibility"] as const;
export const toYear = (value: string) => (value.trim() === "" ? null : Number(value));
export const str = (value: number | null) => (value === null ? "" : String(value));

export const visibilityOptions: { value: ProfileVisibility; label: string; description: string; icon: string }[] = [
  { value: "PUBLIC", label: "Public", description: "Your Academic Mate profile can be discovered by other TXMate members.", icon: "M12 21a9 9 0 100-18 9 9 0 000 18zM3.6 9h16.8M3.6 15h16.8M12 3a15.3 15.3 0 014 9 15.3 15.3 0 01-4 9 15.3 15.3 0 01-4-9 15.3 15.3 0 014-9z" },
  { value: "MEMBERS_ONLY", label: "Members only", description: "Only signed-in TXMate members can view your Academic Mate profile.", icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" },
  { value: "PRIVATE", label: "Private", description: "Your Academic Mate profile will not be publicly discoverable.", icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" },
];

/* Reads a JSON body without throwing, so an HTML error page or empty body can't crash the page. */
export async function readBody(response: Response): Promise<ApiBody | null> {
  try { return (await response.json()) as ApiBody; } catch { return null; }
}

/** Replaces the row with the same key, or adds it at the end. */
export function upsert<T extends { key: string }>(rows: T[], row: T): T[] {
  return rows.some((r) => r.key === row.key) ? rows.map((r) => (r.key === row.key ? row : r)) : [...rows, row];
}


/** Everything the form edits, as held in state. */
export type FormValues = { headline: string; bio: string; teachingExperience: string; yearsExperience: string; profileVisibility: ProfileVisibility; qualifications: QualificationRow[]; experiences: ExperienceRow[] };

/** The request body for a profile. Blank rows are left out; the server validates the rest. Also used to detect unsaved changes. */
export function buildPayload(v: FormValues) {
  return {
    headline: v.headline.trim() || null,
    bio: v.bio.trim() || null,
    teachingExperience: v.teachingExperience.trim() || null,
    yearsExperience: v.yearsExperience.trim() === "" ? null : Number(v.yearsExperience),
    profileVisibility: v.profileVisibility,
    qualifications: v.qualifications
      .filter((q) => q.name.trim() || q.issuer.trim() || q.year.trim() || q.credentialUrl.trim())
      .map((q) => ({ name: q.name, issuer: q.issuer, year: toYear(q.year), credentialUrl: q.credentialUrl })),
    experiences: v.experiences
      .filter((e) => e.title.trim() || e.organisation.trim() || e.description.trim() || e.startYear.trim() || e.endYear.trim())
      .map((e) => ({ title: e.title, organisation: e.organisation, description: e.description, startYear: toYear(e.startYear), endYear: toYear(e.endYear) })),
  };
}

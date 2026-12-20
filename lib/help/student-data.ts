import { requestJson } from "@/lib/client/api";
import { priceBasisText, priceText } from "@/lib/offering-price";

/** What the help assistant knows about the person it is talking to. It comes from their own profile and nothing else. */
export type MyBrief = {
  name: string;
  programme: string;
  yearNumber: number;
  durationYears: number;
  university: string;
  status: string;
  /** The courses they are taking now: enrolled or repeating. */
  courses: { id: string; code: string; name: string }[];
};

export type MateHit = {
  profileId: string;
  name: string;
  image: string | null;
  ratingAverage: number | null;
  ratingCount: number;
  price: string;
  headline: string | null;
};

type MeResponse = {
  error?: string;
  studentProfile?: { status: string };
  user?: { name: string };
  university?: { name: string };
  academic?: {
    programme: { name: string; durationYears: number };
    year: { yearNumber: number };
    courses: { status: string; course: { id: string; code: string; name: string } }[];
  };
};

export async function loadMyBrief(): Promise<MyBrief> {
  const body = await requestJson<MeResponse>("/api/student/me", "Unable to load your details.");
  if (!body.user || !body.studentProfile || !body.university || !body.academic) throw new Error("Unable to load your details.");
  const seen = new Set<string>();
  const courses = body.academic.courses
    .filter((item) => item.status === "ENROLLED" || item.status === "REPEATING")
    .filter((item) => (seen.has(item.course.id) ? false : (seen.add(item.course.id), true)))
    .map((item) => ({ id: item.course.id, code: item.course.code, name: item.course.name }))
    .sort((a, b) => a.code.localeCompare(b.code));
  return {
    name: body.user.name,
    programme: body.academic.programme.name,
    yearNumber: body.academic.year.yearNumber,
    durationYears: body.academic.programme.durationYears,
    university: body.university.name,
    status: body.studentProfile.status,
    courses,
  };
}

type MatesResponse = {
  error?: string;
  academicMates?: {
    rate: string;
    currency: string;
    rateType: string;
    academicMate: { id: string; headline: string | null; user: { name: string; image: string | null }; rating: { average: number | null; count: number } };
  }[];
};

/** The Academic Mates who teach one of the person's courses, best rated first. A mate with several offerings appears once. */
export async function loadMatesForCourse(courseId: string): Promise<MateHit[]> {
  const body = await requestJson<MatesResponse>(`/api/student/academic-mates?courseId=${encodeURIComponent(courseId)}`, "Unable to find Academic Mates right now.");
  const byMate = new Map<string, MateHit>();
  for (const item of body.academicMates ?? []) {
    if (byMate.has(item.academicMate.id)) continue;
    const basis = priceBasisText(item.rateType, item.rate);
    byMate.set(item.academicMate.id, {
      profileId: item.academicMate.id,
      name: item.academicMate.user.name,
      image: item.academicMate.user.image,
      ratingAverage: item.academicMate.rating.average,
      ratingCount: item.academicMate.rating.count,
      price: `${priceText(item.rate, item.currency, item.rateType)}${basis ? ` ${basis}` : ""}`,
      headline: item.academicMate.headline,
    });
  }
  return [...byMate.values()].sort((a, b) => (b.ratingAverage ?? -1) - (a.ratingAverage ?? -1) || a.name.localeCompare(b.name));
}

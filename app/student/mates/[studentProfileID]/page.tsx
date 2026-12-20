"use client";

import { formatPhone } from "@/lib/phone";
import { Icon } from "@/components/ui/icon";
import StudentProfileHero, { Fact } from "@/components/student/student-profile/hero";
import { studentStatusLabel, studentStatusTone } from "@/lib/status-dot";
import { graduateLabel, graduateTitle } from "@/lib/graduate-rules";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import ProfileTabs, { tabButtonId, tabPanelId } from "@/components/student/academic-mate-profile/profile-tabs";
import { Block, Surface } from "@/components/student/academic-mate-profile/profile-ui";

type Course = {
  id: string;
  semester: number | null;
  course: { id: string; code: string; name: string };
  academicYear: { name: string; isCurrent: boolean };
};

type StudentProfile = {
  studentProfile: {
    id: string;
    gender: "MALE" | "FEMALE";
    status: string;
    graduationYear: number | null;
    bio: string | null;
    studentId: string | null;
    phoneNumber: string | null;
  };
  user: { name: string; image: string | null };
  university: { name: string; code: string };
  programme: {
    name: string;
    code: string;
    level: string;
    school: { name: string; code: string };
    department: { name: string; code: string } | null;
  };
  programmeYear: { yearNumber: number };
  courses: Course[];
};

type ApiResponse = { profile?: StudentProfile; error?: string };

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

type TabId = "overview" | "courses" | "contact";

function ProfileSkeleton() {
  return (
    <main className="min-h-screen bg-[#f4f1ed] px-3 py-3 pb-8 sm:px-6 sm:py-4 lg:px-10 lg:py-8" aria-busy="true">
      <div className="mx-auto max-w-6xl animate-pulse motion-reduce:animate-none">
        <span role="status" aria-live="polite" className="sr-only">Loading student profile...</span>
        <section aria-hidden="true" className="overflow-hidden rounded-2xl border border-[#e2d9d0] bg-white shadow-sm lg:rounded-3xl">
          <div className="h-20 bg-gradient-to-br from-[#8f2433] via-[#7d1f2a] to-[#4f121a] sm:h-24 lg:h-44" />
          <div className="px-4 pb-5 lg:px-10 lg:pb-8">
            <div className="-mt-10 h-20 w-20 rounded-full bg-[#e9ddd8] ring-4 ring-white sm:h-24 sm:w-24 lg:-mt-[4.5rem] lg:h-36 lg:w-36 lg:ring-[6px]" />
            <div className="mt-3 h-7 w-52 max-w-[75%] rounded-md bg-[#e8e0d8]" />
            <div className="mt-2.5 h-3 w-64 max-w-full rounded bg-[#f0ebe5]" />
            <div className="mt-4 h-14 rounded-xl bg-[#f6f2ee]" />
          </div>
        </section>
        <section aria-hidden="true" className="mt-3 overflow-hidden rounded-xl border border-[#ece5de] bg-white lg:mt-6 lg:rounded-2xl">
          <div className="h-11 border-b border-[#e2d9d0]" />
          <div className="space-y-3 p-4">
            {Array.from({ length: 5 }, (_, i) => <div key={i} className="h-4 rounded bg-[#f0ebe5]" />)}
          </div>
        </section>
      </div>
    </main>
  );
}

// --- Main Page Component ---

export default function StudentMateProfilePage() {
  const { studentProfileID } = useParams<{ studentProfileID: string }>();
  const router = useRouter();
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  const loadProfile = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/student/mates/${encodeURIComponent(studentProfileID)}`, {
        method: "GET",
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal,
      });
      const body = (await response.json().catch(() => ({}))) as ApiResponse;
      if (!response.ok) throw new Error(body.error || "This student profile is not available.");
      if (!body.profile) throw new Error("This student profile is not available.");
      setProfile(body.profile);
    } catch (cause) {
      if (signal?.aborted || (cause instanceof Error && cause.name === "AbortError")) return;
      setError(cause instanceof Error ? cause.message : "Unable to load this student profile.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [studentProfileID]);

  useEffect(() => {
    const controller = new AbortController();
    void loadProfile(controller.signal); // eslint-disable-line react-hooks/set-state-in-effect
    return () => controller.abort();
  }, [loadProfile]);

  const sortedCourses = useMemo(() => {
    if (!profile) return [];
    return [...profile.courses].sort((a, b) => {
      if (a.semester === null && b.semester !== null) return 1;
      if (a.semester !== null && b.semester === null) return -1;
      if (a.semester !== null && b.semester !== null && a.semester !== b.semester) return a.semester - b.semester;
      return a.course.code.localeCompare(b.course.code);
    });
  }, [profile]);

  if (loading) return <ProfileSkeleton />;

  if (error || !profile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f6f3] px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-lg ring-1 ring-black/5">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f6eaec] text-[#7d1f2a]">
            <Icon name="academic" className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[#282321]">Student Profile Unavailable</h1>
          <p role="alert" className="mt-2 text-[13px] leading-6 text-[#6d6260]">{error || "This student profile is not available."}</p>
          <button
            type="button"
            onClick={() => void loadProfile()}
            className="mt-6 w-full rounded-xl bg-[#7d1f2a] px-5 py-3 text-[13px] font-bold text-white shadow-sm transition hover:bg-[#681923]"
          >
            Try Again
          </button>
          <button
            type="button"
            onClick={() => router.back()}
            className="mt-3 w-full rounded-xl px-5 py-3 text-[13px] font-bold text-[#6d6260] transition hover:bg-[#faf8f6] hover:text-[#7d1f2a]"
          >
            Go back
          </button>
        </div>
      </main>
    );
  }

  const { studentProfile, user, university, programme, programmeYear } = profile;
  const bio = studentProfile.bio?.trim() ?? "";
  const standing = graduateLabel(studentProfile.status);
  const standingHint = graduateTitle(studentProfile.status, studentProfile.graduationYear) ?? undefined;
  const hasContact = Boolean(studentProfile.studentId || studentProfile.phoneNumber);
  const tabs: { id: TabId; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "courses", label: "Courses" },
    ...(hasContact ? [{ id: "contact" as const, label: "Contact" }] : []),
  ];
  const currentTab: TabId = tabs.some((tab) => tab.id === activeTab) ? activeTab : "overview";
  const currentYearName = sortedCourses.find((c) => c.academicYear.isCurrent)?.academicYear.name ?? sortedCourses[0]?.academicYear.name ?? null;
  const meta = [programme.name, standing ? null : `Year ${programmeYear.yearNumber}`, university.code].filter(Boolean).join(" · ");
  const stats = [
    { label: standing ? "Graduation year" : "Year of study", value: String(standing ? (studentProfile.graduationYear ?? "–") : programmeYear.yearNumber) },
    { label: sortedCourses.length === 1 ? "Current course" : "Current courses", value: String(sortedCourses.length) },
    { label: "University", value: university.code },
  ];
  const goBack = () => router.back();
  const standingChip = standing ? (
    <span title={standingHint} className="inline-flex items-center rounded-full bg-[#fbf3e3] px-2.5 py-0.5 text-xs font-semibold text-[#8a6410] ring-1 ring-inset ring-[#ecd9a8]">{standing}</span>
  ) : null;

  return (
    <main className="min-h-screen bg-[#f4f1ed] px-3 py-3 pb-8 sm:px-6 sm:py-4 lg:px-10 lg:py-8">
      <div className="mx-auto max-w-6xl">
        <StudentProfileHero
          name={user.name}
          image={user.image}
          tone={studentStatusTone(studentProfile.status)}
          meta={meta}
          statusLabel={studentStatusLabel(studentProfile.status)}
          badge={standingChip}
          facts={[
            { icon: "presentation", text: programme.name },
            { icon: "landmark", text: university.name },
            ...(currentYearName ? [{ icon: "clock" as const, text: currentYearName }] : []),
          ]}
          stats={stats}
          onBack={goBack}
        />

        <div className="mt-3 lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-7">
          <div className="min-w-0">
            <div className="overflow-hidden rounded-xl border border-[#ece5de] bg-white lg:rounded-2xl">
              <ProfileTabs tabs={tabs} active={currentTab} onChange={setActiveTab} label="Student profile sections" />
            </div>

            <div role="tabpanel" id={tabPanelId(currentTab)} aria-labelledby={tabButtonId(currentTab)} className="mt-3 lg:mt-4">
              {currentTab === "overview" ? (
                <Surface>
                  <Block title="About">
                    {bio ? (
                      <p className="max-w-2xl whitespace-pre-wrap text-[13px] leading-6 text-[#4b423e]">{bio}</p>
                    ) : (
                      <p className="text-[13px] text-[#7a6f6a]">No bio has been provided yet.</p>
                    )}
                  </Block>
                  <Block title="Academic details" icon="academic">
                    <dl className="grid gap-x-8 divide-y divide-[#f3eee8] sm:grid-cols-2 sm:divide-y-0">
                      <Fact icon="university" label="University">{university.name}</Fact>
                      <Fact icon="school" label="School">{programme.school.name}</Fact>
                      {programme.department ? <Fact icon="building" label="Department">{programme.department.name}</Fact> : null}
                      <Fact icon="library" label="Programme">{programme.name} ({programme.code})</Fact>
                      <Fact icon="certificate" label="Degree level">{titleCase(programme.level)}</Fact>
                      {!standing ? <Fact icon="calendar" label="Year of study">Year {programmeYear.yearNumber}</Fact> : null}
                      <Fact icon="user-check" label="Status">{studentStatusLabel(studentProfile.status)}{studentProfile.graduationYear ? ` (${studentProfile.graduationYear})` : ""}</Fact>
                      <Fact icon="user" label="Gender">{studentProfile.gender === "MALE" ? "Male" : "Female"}</Fact>
                    </dl>
                  </Block>
                </Surface>
              ) : null}

              {currentTab === "courses" ? (
                <Surface>
                  <Block title="Current courses" icon="book" aside={<span className="text-xs text-[#6d6260]">{sortedCourses.length} {sortedCourses.length === 1 ? "course" : "courses"}</span>}>
                    {sortedCourses.length === 0 ? (
                      <p className="text-[13px] text-[#7a6f6a]">No current course enrolments are listed.</p>
                    ) : (
                      <ul className="divide-y divide-[#efe8e1]">
                        {sortedCourses.map(({ id, course, semester, academicYear }) => (
                          <li key={id} className="grid gap-0.5 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[96px_minmax(0,1fr)_190px] sm:items-center sm:gap-4">
                            <p className="text-xs font-semibold text-[#7d1f2a]">{course.code}</p>
                            <p className="text-[13px] text-[#282321]">{course.name}</p>
                            <p className="text-xs text-[#6d6260] sm:text-right">{academicYear.name}{semester ? ` · Semester ${semester}` : ""}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Block>
                </Surface>
              ) : null}

              {currentTab === "contact" && hasContact ? (
                <Surface>
                  <Block title="Contact information" icon="inbox">
                    <dl className="divide-y divide-[#f3eee8]">
                      {studentProfile.phoneNumber ? <Fact icon="phone" label="Phone number">{formatPhone(studentProfile.phoneNumber)}</Fact> : null}
                      {studentProfile.studentId ? <Fact icon="id-card" label="Student ID">{studentProfile.studentId}</Fact> : null}
                    </dl>
                  </Block>
                </Surface>
              ) : null}
            </div>
          </div>

          <aside aria-label="Summary" className="hidden space-y-4 lg:sticky lg:top-6 lg:block">
            <div className="rounded-2xl border border-[#ece5de] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#282321]">Summary</h2>
              <dl className="mt-3 divide-y divide-[#f3eee8]">
                <Fact icon="layers" label="Programme">{programme.code} · {programme.name}</Fact>
                <Fact icon="hourglass" label={standing ? "Graduated" : "Year of study"}>{standing ? (studentProfile.graduationYear ?? standing) : `Year ${programmeYear.yearNumber}`}</Fact>
                <Fact icon="list" label="Current courses">{sortedCourses.length}</Fact>
              </dl>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

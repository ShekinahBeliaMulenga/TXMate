"use client";

import Link from "next/link";
import StatusRequestNotice from "@/components/student/status-request-notice";
import { Icon } from "@/components/ui/icon";
import StudentProfileHero, { Fact } from "@/components/student/student-profile/hero";
import ProfileTabs, { tabButtonId, tabPanelId } from "@/components/student/academic-mate-profile/profile-tabs";
import { Block, Surface } from "@/components/student/academic-mate-profile/profile-ui";
import { graduateLabel, graduateTitle } from "@/lib/graduate-rules";
import { formatPhone } from "@/lib/phone";
import { studentStatusLabel, studentStatusTone } from "@/lib/status-dot";
import { useEffect, useMemo, useState } from "react";

type ProfileVisibility = "PUBLIC" | "MEMBERS_ONLY" | "PRIVATE";
type StudentStatus = "ACTIVE" | "COMPLETED" | "GRADUATED" | "SUSPENDED" | "WITHDRAWN";
type StudentCourseStatus = "ENROLLED" | "COMPLETED" | "DROPPED" | "REPEATING";

type StudentCourse = {
  id: string;
  semester: number | null;
  status: StudentCourseStatus;
  isCompulsory: boolean;
  isInCurriculum: boolean;
  electiveGroup: { id: string; name: string; minSelections: number; maxSelections: number } | null;
  course: { id: string; code: string; name: string; description: string | null; credits: number | null };
  academicYear: { id: string; name: string; startDate: string; endDate: string; isCurrent: boolean };
};

type StudentProfileResponse = {
  studentProfile: {
    id: string;
    studentId: string;
    gender: "MALE" | "FEMALE";
    status: StudentStatus;
    phoneNumber: string | null;
    bio: string | null;
    profileVisibility: ProfileVisibility;
    showStudentId: boolean;
    showPhoneNumber: boolean;
    createdAt: string;
    updatedAt: string;
  };
  user: { id: string; name: string; email: string; image: string | null };
  university: { id: string; code: string; name: string; slug: string };
  academicMate: {
    id: string;
    status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
    verificationStatus: "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";
  } | null;
  academic: {
    school: { id: string; code: string; name: string };
    department: { id: string; code: string; name: string } | null;
    programme: { id: string; code: string; name: string; level: string; durationYears: number };
    year: { id: string; yearNumber: number };
    currentAcademicYear: { id: string; name: string; startDate: string; endDate: string; isCurrent: boolean } | null;
    courses: StudentCourse[];
  };
};

// --- Labels ---

const courseStatusLabel: Record<StudentCourseStatus, string> = { ENROLLED: "Enrolled", COMPLETED: "Completed", DROPPED: "Dropped", REPEATING: "Repeating" };
const visibilityLabel: Record<ProfileVisibility, string> = { PUBLIC: "Public profile", MEMBERS_ONLY: "TXMate members", PRIVATE: "Private profile" };

type Tab = "overview" | "courses" | "privacy";
const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "courses", label: "Courses" },
  { id: "privacy", label: "Contact and privacy" },
];

const primaryAction = "inline-flex min-h-10 items-center gap-2 rounded-lg px-1 text-[13px] font-semibold text-[#7d1f2a] transition hover:text-[#4d1019] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40";
const secondaryAction = "inline-flex min-h-10 items-center gap-2 rounded-lg px-1 text-[13px] font-semibold text-[#6b625e] transition hover:text-[#282321] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40";

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

/** Same layout as the loaded page, so nothing jumps when the content arrives. */
function ProfileSkeleton() {
  return (
    <main className="min-h-screen bg-[#f4f1ed] px-3 py-3 pb-8 sm:px-6 sm:py-4 lg:px-10 lg:py-8" aria-busy="true">
      <div className="mx-auto max-w-6xl animate-pulse motion-reduce:animate-none">
        <span role="status" aria-live="polite" className="sr-only">Loading your student profile...</span>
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

export default function StudentProfilePage() {
  const [data, setData] = useState<StudentProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("overview");

  // loading starts as true and error as null, so nothing is set synchronously inside the effect.
  useEffect(() => {
    const controller = new AbortController();
    async function loadProfile() {
      try {
        const response = await fetch("/api/student/me", {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
          signal: controller.signal,
        });
        const contentType = response.headers.get("content-type") ?? "";
        const rawBody = await response.text();
        if (!contentType.includes("application/json")) throw new Error(`Expected a JSON response, but received ${contentType || "non-JSON content"}.`);
        let body: { error?: string } & Partial<StudentProfileResponse>;
        try { body = JSON.parse(rawBody); } catch { throw new Error("The profile service returned invalid JSON."); }
        if (!response.ok) throw new Error(body.error || "Unable to load your student profile.");
        if (!body.studentProfile || !body.user || !body.university || !body.academic) throw new Error("The profile service returned an incomplete profile.");
        setData(body as StudentProfileResponse);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Unable to load your student profile.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadProfile();
    return () => controller.abort();
  }, []);

  const sortedCourses = useMemo(() => {
    if (!data) return [];
    return [...data.academic.courses].sort((a, b) => {
      if (a.semester === null && b.semester !== null) return 1;
      if (a.semester !== null && b.semester === null) return -1;
      if (a.semester !== null && b.semester !== null && a.semester !== b.semester) return a.semester - b.semester;
      return a.course.code.localeCompare(b.course.code);
    });
  }, [data]);

  if (loading) return <ProfileSkeleton />;

  if (error || !data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f4f1ed] px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto w-full max-w-md rounded-2xl border border-[#e2d9d0] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f6eaec] text-[#7d1f2a]">
            <Icon name="academic" className="h-7 w-7" />
          </div>
          <h1 className="text-lg font-semibold text-[#282321]">Profile unavailable</h1>
          <p role="alert" className="mt-2 text-[13px] leading-6 text-[#6d6260]">{error ?? "Your student profile could not be loaded."}</p>
          <button type="button" onClick={() => window.location.reload()} className={`${primaryAction} mt-6 w-full`}>Try again</button>
        </div>
      </main>
    );
  }

  const { studentProfile, user, university, academic } = data;
  const bio = studentProfile.bio?.trim() ?? "";
  const standing = graduateLabel(studentProfile.status);
  const enrolled = sortedCourses.filter((item) => item.status === "ENROLLED").length;
  const currentTab: Tab = TABS.some((tab) => tab.id === activeTab) ? activeTab : "overview";
  // Someone who has finished the programme (awaiting graduation or graduated) is no longer in a year of study.
  const finished = standing !== null;
  const yearOfStudy = `Year ${academic.year.yearNumber} of ${academic.programme.durationYears}`;
  const meta = [academic.programme.name, finished ? null : yearOfStudy, university.code].filter(Boolean).join(" · ");
  const stats = [
    standing ? { label: "Status", value: standing } : { label: "Year of study", value: `${academic.year.yearNumber} of ${academic.programme.durationYears}` },
    { label: enrolled === 1 ? "Enrolled course" : "Enrolled courses", value: String(enrolled) },
    { label: "University", value: university.code },
  ];
  const mateHref = data.academicMate ? "/student/academic-mate" : "/student/academic-mate/edit";
  const actions = (
    <>
      <Link href="/student/settings" className={primaryAction}><Icon name="edit" className="h-4 w-4" />Edit profile</Link>
      <Link href={mateHref} className={secondaryAction}><Icon name={data.academicMate ? "handshake" : "academic"} className="h-4 w-4" />{data.academicMate ? "Academic Mate profile" : "Become an Academic Mate"}</Link>
    </>
  );

  return (
    <main className="min-h-screen bg-[#f4f1ed] px-3 py-3 pb-8 sm:px-6 sm:py-4 lg:px-10 lg:py-8">
      <div className="mx-auto max-w-6xl">
        <StudentProfileHero
          name={user.name}
          image={user.image}
          tone={studentStatusTone(studentProfile.status)}
          meta={meta}
          statusLabel={studentStatusLabel(studentProfile.status)}
          badge={standing ? <span title={graduateTitle(studentProfile.status, null) ?? undefined} className="inline-flex items-center rounded-full bg-[#fbf3e3] px-2.5 py-0.5 text-xs font-semibold text-[#8a6410] ring-1 ring-inset ring-[#ecd9a8]">{standing}</span> : null}
          facts={[
            { icon: "presentation", text: academic.programme.name },
            { icon: "landmark", text: university.name },
            ...(academic.currentAcademicYear ? [{ icon: "clock" as const, text: academic.currentAcademicYear.name }] : []),
          ]}
          stats={stats}
          action={actions}
        />

        <div className="mt-3 empty:hidden sm:mt-4"><StatusRequestNotice /></div>

        <div className="mt-3 lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-7">
          <div className="min-w-0">
            <div className="overflow-hidden rounded-xl border border-[#ece5de] bg-white lg:rounded-2xl">
              <ProfileTabs tabs={TABS} active={currentTab} onChange={setActiveTab} label="Your profile sections" />
            </div>

            <div role="tabpanel" id={tabPanelId(currentTab)} aria-labelledby={tabButtonId(currentTab)} className="mt-3 lg:mt-4">
              {currentTab === "overview" ? (
                <Surface>
                  <Block title="About">
                    {bio ? (
                      <p className="max-w-2xl whitespace-pre-wrap text-[13px] leading-6 text-[#4b423e]">{bio}</p>
                    ) : (
                      <p className="text-[13px] text-[#7a6f6a]">You haven&apos;t added a bio yet. <Link href="/student/settings" className="font-semibold text-[#7d1f2a] hover:underline">Add one in Settings</Link>.</p>
                    )}
                  </Block>
                  <Block title="Academic details" icon="academic">
                    <dl className="grid gap-x-8 divide-y divide-[#f3eee8] sm:grid-cols-2 sm:divide-y-0">
                      <Fact icon="university" label="University">{university.name}</Fact>
                      <Fact icon="school" label="School">{academic.school.name}</Fact>
                      <Fact icon="building" label="Department">{academic.department?.name ?? "Not assigned"}</Fact>
                      <Fact icon="library" label="Programme">{academic.programme.name} ({academic.programme.code})</Fact>
                      <Fact icon="certificate" label="Degree level">{titleCase(academic.programme.level)}</Fact>
                      {finished ? null : <Fact icon="calendar" label="Year of study">{yearOfStudy}</Fact>}
                      {academic.currentAcademicYear ? <Fact icon="calendarClock" label="Academic year">{academic.currentAcademicYear.name}</Fact> : null}
                      <Fact icon="user-check" label="Status">{studentStatusLabel(studentProfile.status)}</Fact>
                    </dl>
                  </Block>
                </Surface>
              ) : null}

              {currentTab === "courses" ? (
                <Surface>
                  <Block title="Course enrolment" icon="book" aside={<span className="text-xs text-[#6d6260]">{sortedCourses.length} {sortedCourses.length === 1 ? "course" : "courses"}</span>}>
                    {sortedCourses.length === 0 ? (
                      <p className="text-[13px] text-[#7a6f6a]">No courses are assigned to you for this period.</p>
                    ) : (
                      <ul className="divide-y divide-[#efe8e1]">
                        {sortedCourses.map((item) => (
                          <li key={item.id} className="grid gap-0.5 py-2.5 first:pt-0 last:pb-0 sm:grid-cols-[96px_minmax(0,1fr)_170px_90px] sm:items-center sm:gap-3">
                            <p className="text-xs font-semibold text-[#7d1f2a]">{item.course.code}</p>
                            <p className="text-[13px] text-[#282321]">{item.course.name}</p>
                            <p className="text-xs text-[#6d6260]">
                              {!item.isInCurriculum ? "Outside current curriculum" : item.isCompulsory ? "Compulsory" : item.electiveGroup ? `Elective (${item.electiveGroup.name})` : "Elective"}
                            </p>
                            <p className={`text-xs font-medium sm:text-right ${item.status === "ENROLLED" ? "text-[#7d1f2a]" : item.status === "COMPLETED" ? "text-emerald-700" : item.status === "REPEATING" ? "text-amber-700" : "text-[#6d6260]"}`}>
                              {courseStatusLabel[item.status]}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </Block>
                </Surface>
              ) : null}

              {currentTab === "privacy" ? (
                <Surface>
                  <Block title="Contact information" icon="inbox">
                    <dl className="divide-y divide-[#f3eee8]">
                      <Fact icon="mail" label="Email address"><span className="break-all">{user.email}</span></Fact>
                      <Fact icon="phone" label="Phone number">
                        {studentProfile.phoneNumber ? `${formatPhone(studentProfile.phoneNumber)}${studentProfile.showPhoneNumber ? "" : " (hidden from others)"}` : "Not provided"}
                      </Fact>
                      <Fact icon="id-card" label="Student ID">{studentProfile.showStudentId ? studentProfile.studentId : `${studentProfile.studentId} (hidden from others)`}</Fact>
                    </dl>
                  </Block>
                  <Block title="Privacy" icon="lock">
                    <dl className="divide-y divide-[#f3eee8]">
                      <Fact icon="eye" label="Who can see your profile">{visibilityLabel[studentProfile.profileVisibility]}</Fact>
                    </dl>
                    <p className="mt-3 text-xs text-[#6d6260]">You can change these in <Link href="/student/settings" className="font-semibold text-[#7d1f2a] hover:underline">Settings</Link>.</p>
                  </Block>
                </Surface>
              ) : null}
            </div>
          </div>

          <aside aria-label="Summary" className="hidden space-y-4 lg:sticky lg:top-6 lg:block">
            <div className="rounded-2xl border border-[#ece5de] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#282321]">Summary</h2>
              <dl className="mt-3 divide-y divide-[#f3eee8]">
                <Fact icon="layers" label="Programme">{academic.programme.code} · {academic.programme.name}</Fact>
                {finished ? null : <Fact icon="hourglass" label="Year of study">{yearOfStudy}</Fact>}
                <Fact icon="list" label="Enrolled courses">{enrolled}</Fact>
                <Fact icon="shield" label="Profile visibility">{visibilityLabel[studentProfile.profileVisibility]}</Fact>
              </dl>
            </div>
          </aside>
        </div>

        <p className="mt-8 text-center text-xs text-[#8a7f7a]">Member since {formatDate(studentProfile.createdAt)}</p>
      </div>
    </main>
  );
}

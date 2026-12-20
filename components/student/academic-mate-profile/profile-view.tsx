"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AsideCard, FactList, WeekGlance, type FactRow } from "@/components/student/academic-mate-profile/aside-cards";
import AboutTab from "@/components/student/academic-mate-profile/about-tab";
import AvailabilityTab from "@/components/student/academic-mate-profile/availability-tab";
import CoursePickerDialog from "@/components/student/academic-mate-profile/course-picker-dialog";
import CoursesTab from "@/components/student/academic-mate-profile/courses-tab";
import DesktopHero, { type HeroFact } from "@/components/student/academic-mate-profile/desktop-hero";
import { experienceShort, offeringPriceLabel } from "@/components/student/academic-mate-profile/format";
import ProfileHeader from "@/components/student/academic-mate-profile/profile-header";
import ProfileTabs, { tabButtonId, tabPanelId, type TabItem } from "@/components/student/academic-mate-profile/profile-tabs";
import RequestCta from "@/components/student/academic-mate-profile/request-cta";
import ReviewsTab from "@/components/student/academic-mate-profile/reviews-tab";
import type { Offering, ProfileResponse, RequestStatus, TabId, Weekday } from "@/components/student/academic-mate-profile/types";
import { graduateLabel } from "@/lib/graduate-rules";
import { useInView } from "@/components/student/academic-mate-profile/use-in-view";
import ProfileSkeleton from "@/components/student/academic-mate-profile/profile-skeleton";
import SessionRequestDialog from "@/components/student/session-request-dialog";

type ApiError = { error?: string; message?: string };

const TABS: readonly TabItem[] = [
  { id: "about", label: "About" },
  { id: "courses", label: "Courses" },
  { id: "reviews", label: "Reviews" },
  { id: "availability", label: "Availability" },
];

/**
 * An Academic Mate's profile exactly as students see it: compact card on phones, masthead on wide screens, tabs and side
 * column. The public page and the owner's preview both render this, so they cannot drift apart.
 */
export default function ProfileView({ profileId, banner }: { profileId: string; /** Shown above the profile, for example the preview notice. */ banner?: ReactNode }) {
  const router = useRouter();
  const [data, setData] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyOfferingId, setBusyOfferingId] = useState<string | null>(null);
  const [requestingOffering, setRequestingOffering] = useState<Offering | null>(null);
  const [pickingCourse, setPickingCourse] = useState(false);
  const [tab, setTab] = useState<TabId>("about");
  const tabsRef = useRef<HTMLDivElement>(null);
  const [ctaRef, ctaInView] = useInView<HTMLDivElement>();

  const loadProfile = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch(`/api/student/academic-mates/${encodeURIComponent(profileId)}`, {
      method: "GET", headers: { Accept: "application/json" }, cache: "no-store", signal,
    });
    const body = await response.json().catch(() => ({} as ApiError));
    if (!response.ok) throw new Error((body as ApiError).error || "Unable to load this Academic Mate profile.");
    setData(body as ProfileResponse);
  }, [profileId]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); // eslint-disable-line react-hooks/set-state-in-effect
    setError(null);
    loadProfile(controller.signal)
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Unable to load this Academic Mate profile.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [loadProfile]);

  const sortedOfferings = useMemo(
    () => (data ? [...data.offerings].sort((a, b) => a.course.code.localeCompare(b.course.code)) : []),
    [data]
  );

  function goBack() {
    if (window.history.length > 1) router.back();
    else router.push("/student/find-academic-mate");
  }

  function chooseCourse() {
    if (!data?.viewer.canRequest || busyOfferingId) return;
    setActionError(null);
    setPickingCourse(true);
  }

  function handleRequest(offering: Offering) {
    if (!data?.viewer.canRequest || busyOfferingId) return;
    setActionError(null);
    setRequestingOffering(offering);
  }

  async function handleCancel(offering: Offering) {
    const request = data?.requestsByOffering[offering.id];
    if (!request || request.hasSession || busyOfferingId) return;
    setBusyOfferingId(offering.id);
    setActionError(null);
    try {
      const response = await fetch(`/api/student/mate-requests/${encodeURIComponent(request.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "CANCELLED" }),
      });
      const body = await response.json().catch(() => ({} as ApiError));
      if (!response.ok) throw new Error((body as ApiError).error || "Unable to cancel the request.");
      setData((current) => {
        if (!current) return current;
        const requestsByOffering = { ...current.requestsByOffering };
        delete requestsByOffering[offering.id];
        return { ...current, requestsByOffering };
      });
      await loadProfile().catch(() => undefined);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to cancel the request.");
    } finally {
      setBusyOfferingId(null);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f4f1ed] px-3 py-3 sm:px-6 sm:py-4 lg:px-10 lg:py-8">
        {banner ? <div className="mx-auto mb-3 max-w-6xl lg:mb-5">{banner}</div> : null}
        <ProfileSkeleton />
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="min-h-screen bg-[#f4f1ed] px-3 py-6 sm:px-6 lg:px-8">
        <div role="alert" className="mx-auto max-w-md rounded-2xl border border-[#e2d9d0] bg-white p-6 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-[#282321]">Couldn’t load this Academic Mate profile</h1>
          <p className="mt-2 text-[13px] leading-5 text-[#6d6260]">{error ?? "This Academic Mate profile could not be loaded."}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-4 rounded-xl bg-[#7d1f2a] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2">Try again</button>
          <div><Link href="/student/find-academic-mate" className="mt-3 inline-block text-[13px] font-semibold text-[#7d1f2a] hover:underline">Back to Find Academic Mate</Link></div>
        </div>
      </main>
    );
  }

  const { profile, user, student, experiences, qualifications, reviews, reviewerStats, statistics, viewer, requestsByOffering } = data;
  const showStickyCta = viewer.canRequest && !ctaInView;

  const cta = (compact: boolean) => (
    <RequestCta viewer={viewer} offerings={sortedOfferings} requestsByOffering={requestsByOffering} onRequest={handleRequest} onChooseCourse={chooseCourse} compact={compact} />
  );

  const graduate = student ? graduateLabel(student.status) : null;
  const heroFacts: HeroFact[] = student ? [
    { icon: "graduation", text: [student.programme.name, graduate ? null : `Year ${student.programmeYear.yearNumber}`].filter(Boolean).join(", ") },
    { icon: "university", text: student.university.name },
  ] : [];
  const heroStats = [
    { label: "Courses", value: String(statistics.totalOfferings) },
    { label: "Rating", value: statistics.averageRating !== null && statistics.totalReviews > 0 ? statistics.averageRating.toFixed(1) : "None yet" },
    { label: "Reviews", value: String(statistics.totalReviews) },
    { label: "Experience", value: experienceShort(profile.yearsExperience) },
  ];
  const glanceRows: FactRow[] = student ? [
    { icon: "university", label: "University", value: student.university.name },
    { icon: "graduation", label: "Programme", value: student.programme.name },
    ...(student.department ? [{ icon: "building" as const, label: "Department", value: student.department.name }] : []),
  ] : [];
  const activeSlots = data.availability.filter((slot) => slot.isActive);
  const availableDays = new Set<Weekday>(activeSlots.map((slot) => slot.day));

  return (
    <main className={`min-h-screen bg-[#f4f1ed] px-3 py-3 sm:px-6 sm:py-4 lg:px-10 lg:py-8 ${viewer.canRequest ? "pb-24 lg:pb-8" : "pb-6"}`}>
      <div className="mx-auto max-w-6xl">
        {banner ? <div className="mb-3 lg:mb-5">{banner}</div> : null}
        {/* Phones and tablets: the compact card. Wide screens: the full-width masthead below. */}
        <div className="lg:hidden">
          <ProfileHeader profile={profile} user={user} student={student} statistics={statistics} onBack={goBack} action={<div ref={ctaRef}>{cta(false)}</div>} />
        </div>
        <DesktopHero
          name={user.name}
          image={user.image}
          mateStatus={profile.status}
          studentStatus={student?.status}
          graduationYear={student?.graduationYear}
          verification={profile.verificationStatus}
          headline={profile.headline}
          facts={heroFacts}
          rating={statistics.averageRating}
          reviewCount={statistics.totalReviews}
          stats={heroStats}
          onBack={goBack}
          action={cta(false)}
        />

        <div className="mt-3 lg:mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-7">
          <div ref={tabsRef} className="min-w-0 scroll-mt-4">
            {actionError ? <div role="alert" className="mb-3 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs text-red-700">{actionError}</div> : null}

            <div className="overflow-hidden rounded-xl border border-[#ece5de] bg-white lg:rounded-2xl">
              <ProfileTabs tabs={TABS} active={tab} onChange={setTab} />
            </div>

            <div role="tabpanel" id={tabPanelId(tab)} aria-labelledby={tabButtonId(tab)} className="mt-3 lg:mt-4">
              {tab === "about" ? <AboutTab profile={profile} student={student} offerings={sortedOfferings} experiences={experiences} qualifications={qualifications} /> : null}
              {tab === "courses" ? (
                <CoursesTab offerings={sortedOfferings} requestsByOffering={requestsByOffering} viewer={viewer} busyOfferingId={busyOfferingId} onCancel={(offering) => void handleCancel(offering)} />
              ) : null}
              {tab === "reviews" ? <ReviewsTab reviews={reviews} reviewerStats={reviewerStats} statistics={statistics} /> : null}
              {tab === "availability" ? <AvailabilityTab slots={data.availability} offerings={sortedOfferings} /> : null}
            </div>
          </div>

          <aside aria-label="Summary" className="hidden space-y-4 lg:sticky lg:top-6 lg:block">
            {sortedOfferings.length > 0 ? (
              <AsideCard title="Courses and rates" icon="book">
                <ul className="divide-y divide-[#efe8e1]">
                  {sortedOfferings.slice(0, 4).map((offering) => (
                    <li key={offering.id} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
                      <span className="min-w-0 truncate text-[13px] font-medium text-[#282321]" title={offering.course.name}>{offering.course.code}</span>
                      <span className="shrink-0 text-xs font-semibold text-[#7d1f2a]">{offeringPriceLabel(offering)}</span>
                    </li>
                  ))}
                </ul>
                {sortedOfferings.length > 4 ? <button type="button" onClick={() => setTab("courses")} className="mt-2 text-xs font-semibold text-[#7d1f2a] hover:underline">See all {sortedOfferings.length} courses</button> : null}
              </AsideCard>
            ) : null}
            {glanceRows.length > 0 ? <AsideCard title="Academic background" icon="library"><FactList rows={glanceRows} /></AsideCard> : null}
            <AsideCard title="Weekly availability" icon="calendar"><WeekGlance days={availableDays} slotCount={activeSlots.length} /></AsideCard>
          </aside>
        </div>
      </div>

      {showStickyCta ? (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 border-t border-[#e2d9d0] bg-white/95 px-3 py-2 backdrop-blur lg:hidden">
          {cta(true)}
        </div>
      ) : null}

      {pickingCourse && (
        <CoursePickerDialog
          mateName={user.name}
          offerings={sortedOfferings}
          requestsByOffering={requestsByOffering}
          onPick={handleRequest}
          onClose={() => setPickingCourse(false)}
        />
      )}

      {requestingOffering && (
        <SessionRequestDialog
          offering={{
            id: requestingOffering.id,
            course: requestingOffering.course,
            title: requestingOffering.title,
            rate: requestingOffering.rate,
            currency: requestingOffering.currency,
            rateType: requestingOffering.rateType,
            sessionDurationMinutes: requestingOffering.sessionDurationMinutes,
            academicMateName: user.name,
          }}
          onClose={() => setRequestingOffering(null)}
          onSubmitted={(request) => {
            setData((current) => current ? {
              ...current,
              requestsByOffering: {
                ...current.requestsByOffering,
                [requestingOffering.id]: {
                  id: request.id,
                  status: request.status as RequestStatus,
                  hasSession: false,
                },
              },
            } : current);
            void loadProfile().catch(() => undefined);
          }}
        />
      )}
    </main>
  );
}
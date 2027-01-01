"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import MateProfileRequired from "@/components/student/mate-profile-required";
import { Icon } from "@/components/ui/icon";
import { Bone, SkeletonRegion } from "@/components/ui/skeleton";
import { isMateProfileMissing } from "@/lib/client/mate-profile-missing";
import { readJsonStrict } from "@/lib/client/read-json";
import OfferingForm, { LIST_HREF } from "./offering-form";
import type { Course, Offering } from "./shared";

/** Loads what the offering form needs, then shows the form. Pass `offeringId` to edit, leave it out to add. */
export default function OfferingFormScreen({ offeringId }: { offeringId?: string }) {
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [offering, setOffering] = useState<Offering | null>(null);
  const [noMateProfile, setNoMateProfile] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [coursesResponse, offeringsResponse] = await Promise.all([
          fetch("/api/student/academic-mate/courses", { cache: "no-store", headers: { Accept: "application/json" } }),
          offeringId
            ? fetch("/api/student/academic-mate/offerings", { cache: "no-store", headers: { Accept: "application/json" } })
            : Promise.resolve(null),
        ]);
        const coursesBody = await readJsonStrict(coursesResponse);
        const offeringsBody = offeringsResponse ? await readJsonStrict(offeringsResponse) : null;
        if (cancelled) return;

        if (
          isMateProfileMissing(coursesResponse.status, coursesBody.error) ||
          (offeringsResponse && offeringsBody && isMateProfileMissing(offeringsResponse.status, offeringsBody.error))
        ) {
          setNoMateProfile(true);
          return;
        }
        if (!coursesResponse.ok) {
          throw new Error(typeof coursesBody.error === "string" ? coursesBody.error : "Unable to load available courses.");
        }
        let found: Offering | null = null;
        if (offeringId) {
          if (!offeringsResponse?.ok || !offeringsBody) {
            throw new Error(typeof offeringsBody?.error === "string" ? offeringsBody.error : "Unable to load your offerings.");
          }
          const list = Array.isArray(offeringsBody.offerings) ? (offeringsBody.offerings as Offering[]) : [];
          found = list.find((item) => item.id === offeringId) ?? null;
          if (!found) throw new Error("This offering was not found. It may have been removed.");
        }
        setOffering(found);
        setCourses(Array.isArray(coursesBody.courses) ? (coursesBody.courses as Course[]) : []);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Unable to load this page.");
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [offeringId]);

  if (noMateProfile) {
    return (
      <main className="min-h-screen bg-[#f4f1ed] px-4 py-6 sm:px-6">
        <MateProfileRequired service="your courses" />
      </main>
    );
  }

  const editing = Boolean(offeringId);

  return (
    <main className="min-h-screen bg-[#f4f1ed] antialiased">
      <div className="mx-auto max-w-3xl px-4 py-2 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link href={LIST_HREF} aria-label="Back to your course offers" title="Back to your course offers" className="-ml-2 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#7d1f2a] transition hover:bg-[#7d1f2a]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 focus-visible:ring-offset-2">
            <Icon name="arrowLeft" className="h-5 w-5" />
          </Link>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#282321] sm:text-2xl">
            {editing ? "Edit offering" : "Add an offering"}
          </h1>
        </div>

        {error ? (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50/80 px-4 py-3.5 text-sm text-red-800 shadow-sm">
            {error}
          </div>
        ) : courses === null ? (
          <SkeletonRegion label="Loading the form…" className="space-y-4">
            <div className="rounded-2xl border border-[#e2d9d0] bg-white p-6 shadow-sm">
              <Bone className="h-4 w-40" />
              <Bone className="mt-4 h-10 w-full" />
              <Bone className="mt-4 h-10 w-full" />
              <Bone className="mt-4 h-24 w-full" />
            </div>
          </SkeletonRegion>
        ) : (
          <OfferingForm courses={courses} offering={offering} />
        )}
      </div>
    </main>
  );
}

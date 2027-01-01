"use client";

import { Bone, SkeletonRegion } from "@/components/ui/skeleton";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ConfirmDialog from "@/components/ConfirmDialog";
import { priceText } from "@/lib/offering-price";
import { readJsonStrict } from "@/lib/client/read-json";
import Pager from "@/components/ui/pager";
import MateProfileRequired from "@/components/student/mate-profile-required";
import { isMateProfileMissing } from "@/lib/client/mate-profile-missing";
import { pageWindow } from "@/lib/paginate";
import { BookIcon, inputClass, type Offering, type RateType } from "@/components/student/offerings/shared";

const OFFERINGS_PER_PAGE = 6;

function formatRateType(rateType: RateType) {
  switch (rateType) {
    case "PER_SESSION":
      return "Per session";
    case "PER_HOUR":
      return "Per hour";
    case "PER_WEEK":
      return "Per week";
    case "PER_MONTH":
      return "Per month";
    case "PER_COURSE":
      return "Per course";
    case "CUSTOM":
      return "Custom";
    case "FREE":
      return "Free";
    default:
      return rateType;
  }
}

function formatDuration(minutes: number) {
  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (remainingMinutes === 0) {
    return `${hours} hr${hours === 1 ? "" : "s"}`;
  }

  return `${hours} hr ${remainingMinutes} min`;
}

function formatStatus(value: string) {
  return value
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function statusTone(value: string) {
  if (value === "ACTIVE" || value === "VERIFIED") return "text-emerald-700";
  if (value === "PENDING" || value === "UNVERIFIED") return "text-amber-700";
  return "text-[#8a817a]";
}


function PencilIcon({ className }: { className: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M16.862 4.487a2.121 2.121 0 013 3L8.25 19.099 4 20l.901-4.25L16.862 4.487z"
      />
    </svg>
  );
}

function TrashIcon({ className }: { className: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M4 7h16M10 11v6m4-6v6M9 7V5.75A1.75 1.75 0 0110.75 4h2.5A1.75 1.75 0 0115 5.75V7m-9 0 .9 12.15A2 2 0 008.895 21h6.21a2 2 0 001.995-1.85L18 7"
      />
    </svg>
  );
}

function ClockIcon({ className }: { className: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

function UsersIcon({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5" />
      <path d="M16 5.2a3 3 0 0 1 0 5.6M18 14c1.8.6 3 2.2 3 5" />
    </svg>
  );
}

function ShieldCheckIcon({ className }: { className: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"
      />
    </svg>
  );
}

function InfoIcon({ className }: { className: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"
      />
    </svg>
  );
}


export default function AcademicMateOfferingsPage() {
  const [offerings, setOfferings] = useState<Offering[]>([]);

  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [reactivatingId, setReactivatingId] = useState<string | null>(null);
  const [confirmAction, setConfirmAction] = useState<{ type: "delete"; offering: Offering } | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [offeringSearch, setOfferingSearch] = useState("");
  const [offeringPage, setOfferingPage] = useState(1);
  /** True when the signed-in student has not created an Academic Mate profile yet. */
  const [noMateProfile, setNoMateProfile] = useState(false);

  const filteredOfferings = useMemo(() => {
    const query = offeringSearch.trim().toLowerCase();

    if (!query) {
      return offerings;
    }

    return offerings.filter((offering) =>
      [
        offering.course.code,
        offering.course.name,
        offering.title ?? "",
        offering.description ?? "",
        formatRateType(offering.rateType),
      ].some((value) => value.toLowerCase().includes(query)),
    );
  }, [offeringSearch, offerings]);

  const loadData = useCallback(async () => {
    try {
      const offeringsResponse = await fetch("/api/student/academic-mate/offerings", {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      const offeringsBody = await readJsonStrict(offeringsResponse);

      if (isMateProfileMissing(offeringsResponse.status, offeringsBody.error)) {
        setNoMateProfile(true);
        return;
      }

      if (!offeringsResponse.ok) {
        throw new Error(
          typeof offeringsBody.error === "string"
            ? offeringsBody.error
            : "Unable to load your offerings.",
        );
      }

      setOfferings(
        Array.isArray(offeringsBody.offerings)
          ? (offeringsBody.offerings as Offering[])
          : [],
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load your offerings.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Loads the page's data on mount; the state is set once the request returns.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadData();
  }, [loadData]);

  useEffect(() => {
    // The add and edit pages come back here with ?saved=added or ?saved=updated. Show it once, then tidy the address.
    const saved = new URLSearchParams(window.location.search).get("saved");
    if (saved !== "added" && saved !== "updated") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSuccess(saved === "updated" ? "Your offering has been updated." : "Your offering has been added.");
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  async function handleDelete(offering: Offering) {
    setDeletingId(offering.id);
    setError("");
    setSuccess("");
    try {
      const response = await fetch(
        `/api/student/academic-mate/offerings/${offering.id}`,
        {
          method: "DELETE",
          headers: {
            Accept: "application/json",
          },
        },
      );
      const body = await readJsonStrict(response);
      if (!response.ok) {
        throw new Error(
          typeof body.error === "string"
            ? body.error
            : "Unable to delete the offering.",
        );
      }
      const deactivated = body.deactivated === true;

      if (deactivated) {
        setOfferings((current) =>
          current.map((item) =>
            item.id === offering.id
              ? { ...item, status: "INACTIVE" }
              : item,
          ),
        );
      
        setSuccess(
          `${offering.course.code} is now inactive. Existing requests and bookings are preserved.`,
        );
      } else {
        setOfferings((current) =>
          current.filter((item) => item.id !== offering.id),
        );
      
        setSuccess(`${offering.course.code} has been removed from your offerings.`);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete the offering.",
      );
    } finally {
      setDeletingId(null);
      setConfirmAction(null);
    }
  }

  async function handleReactivate(offering: Offering) {
    if (reactivatingId) return;
  
    setReactivatingId(offering.id);
    setError("");
    setSuccess("");
  
    try {
      const response = await fetch(
        `/api/student/academic-mate/offerings/${offering.id}`,
        {
          method: "PATCH",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status: "ACTIVE" }),
        },
      );
  
      const body = await readJsonStrict(response);
  
      if (!response.ok) {
        throw new Error(
          typeof body.error === "string"
            ? body.error
            : "Unable to reactivate the offering.",
        );
      }
  
      const updated =
        body.offering && typeof body.offering === "object"
          ? (body.offering as Offering)
          : { ...offering, status: "ACTIVE" as const };
  
      setOfferings((current) =>
        current.map((item) => (item.id === offering.id ? updated : item)),
      );
      setSuccess(`${offering.course.code} is active again and visible to students.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to reactivate the offering.",
      );
    } finally {
      setReactivatingId(null);
    }
  }

  if (noMateProfile) {
    return (
      <main className="min-h-screen bg-[#f4f1ed] px-4 py-6 sm:px-6">
        <MateProfileRequired service="your courses" />
      </main>
    );
  }

  const offeringsWindow = pageWindow(filteredOfferings.length, offeringPage, OFFERINGS_PER_PAGE);

  return (
    <main className="min-h-screen bg-[#f4f1ed] antialiased">
      <div className="mx-auto max-w-6xl px-4 py-2 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="mt-4 text-xl font-semibold tracking-tight text-[#282321] sm:text-2xl">
                Your Course offers
              </h1>

              <p className="mt-1 text-sm text-[#6d6260]">
                Manage the courses you can support, your pricing arrangement,
                and the terms students will see when they discover you.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/student/academic-mate/offerings/new"
                className="inline-flex items-center justify-center rounded-xl bg-[#7d1f2a] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#681923] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/40"
              >
                Add offering
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e2d9d0] bg-white px-3 py-1 text-xs font-semibold text-[#4e4742] shadow-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7d1f2a]" />
                <span className="font-bold text-[#241f1c]">
                  {offerings.length}
                </span>
                <span>{offerings.length === 1 ? "offering" : "offerings"}</span>
              </span>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-3.5 text-sm text-red-800 shadow-sm"
          >
            <svg
              className="h-5 w-5 flex-shrink-0 text-red-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3.5 text-sm text-emerald-800 shadow-sm"
          >
            <svg
              className="h-5 w-5 flex-shrink-0 text-emerald-600"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>{success}</span>
          </div>
        )}

        <div>
          <section className="flex flex-col overflow-hidden rounded-2xl border border-[#e2d9d0] bg-white shadow-sm">
            <div className="border-b border-[#e2d9d0]/70 bg-[#faf8f6] px-6 py-4 sm:px-8">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-[#241f1c]">
                    Your offers
                  </h2>
                  <p className="text-xs text-[#6b625c]">
                    Each offering can be modified independently.
                  </p>
                </div>

                {offerings.length > 0 && (
                  <span className="shrink-0 rounded-full bg-[#7d1f2a]/10 px-2.5 py-1 text-[11px] font-bold text-[#7d1f2a]">
                    {offeringSearch.trim()
                      ? `${filteredOfferings.length} of ${offerings.length}`
                      : offerings.length}
                  </span>
                )}
              </div>
            </div>

            {offerings.length > 0 && (
              <div className="border-b border-[#e2d9d0]/70 bg-white px-6 py-3 sm:px-8">
                <div className="relative">
                  <svg
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9a918a]"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z"
                    />
                  </svg>

                  <input
                    type="search"
                    value={offeringSearch}
                    onChange={(event) => { setOfferingSearch(event.target.value); setOfferingPage(1); }}
                    placeholder="Search your offerings"
                    aria-label="Search your offerings"
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>
            )}

            <div className="space-y-4 bg-[#faf8f6] p-4 sm:p-5">
              {loading ? (
                <SkeletonRegion label="Loading your courses…" className="space-y-4">
                  {[0, 1].map((card) => (
                    <div key={card} className="rounded-xl border border-[#e2d9d0] bg-white p-5 shadow-sm">
                      <div className="flex items-baseline gap-2"><Bone className="h-3.5 w-16" /><Bone className="h-4 w-44 max-w-[60%]" /></div>
                      <Bone className="mt-2 h-3.5 w-full" />
                      <Bone className="mt-1.5 h-3.5 w-2/3" />
                      <div className="mt-3 flex flex-wrap gap-x-3.5 gap-y-2"><Bone className="h-3.5 w-28" /><Bone className="h-3.5 w-20" /><Bone className="h-3.5 w-16" /><Bone className="h-3.5 w-20" /></div>
                    </div>
                  ))}
                </SkeletonRegion>
              ) : offerings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#d8cec5] bg-white px-6 py-12 text-center sm:px-8">
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#f6f1ec] text-[#7d1f2a]">
                    <BookIcon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-[#302a26]">
                    No offerings yet
                  </h3>
                  <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-[#746b65]">
                    Add a course to make your academic support
                    available through TXMate.
                  </p>

                  <Link
                    href="/student/academic-mate/offerings/new"
                    className="mt-4 inline-flex rounded-xl bg-[#7d1f2a] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#681923] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/40"
                  >
                    Add an offering
                  </Link>
                </div>
              ) : filteredOfferings.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#d8cec5] bg-white px-6 py-10 text-center">
                  <h3 className="text-sm font-bold text-[#302a26]">
                    No matching offerings
                  </h3>
                  <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-[#746b65]">
                    Nothing matches &ldquo;{offeringSearch.trim()}&rdquo;. Try a
                    course code, course name, or a word from the description.
                  </p>
                  <button
                    type="button"
                    onClick={() => { setOfferingSearch(""); setOfferingPage(1); }}
                    className="mt-4 inline-flex rounded-xl border border-[#d8cec5] bg-white px-4 py-2 text-xs font-semibold text-[#4e4742] transition hover:bg-[#f6f1ec] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/20"
                  >
                    Clear search
                  </button>
                </div>
              ) : (
                <ul className="-m-4 space-y-2 bg-white sm:-m-5">
                  {filteredOfferings.slice(offeringsWindow.start, offeringsWindow.end).map((offering) => {
                    const deleting = deletingId === offering.id;

                    return (
                      <li
                        key={offering.id}
                        className={`rounded-xl border border-[#e2d9d0] bg-white p-5 shadow-sm ${
                          deleting ? "opacity-60" : ""
                        }`}
                      >
                        {/* Course + actions */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex min-w-0 items-baseline gap-2">
                              <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-[#7d1f2a]">
                                {offering.course.code}
                              </span>
                              <h3 className="truncate text-sm font-semibold text-[#241f1c]">
                                {offering.course.name}
                              </h3>
                            </div>

                            {offering.title && (
                              <p className="mt-0.5 truncate text-xs text-[#6b625c]">
                                {offering.title}
                              </p>
                            )}
                          </div>

                          <div className="-mr-1.5 -mt-1 flex shrink-0 items-center">
                            <Link
                              href={`/student/academic-mate/offerings/${offering.id}/edit`}
                              aria-label={`Edit ${offering.course.code} offering`}
                              title="Edit"
                              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6b625c] transition hover:bg-[#f6f1ec] hover:text-[#7d1f2a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/30 ${deleting ? "pointer-events-none opacity-50" : ""}`}
                            >
                              <PencilIcon className="h-4 w-4" />
                            </Link>

                            {offering.status !== "INACTIVE" && (
                              <button
                                type="button"
                                onClick={() => setConfirmAction({ type: "delete", offering })}
                                disabled={deleting}
                                aria-label={
                                  deleting
                                    ? `Deleting ${offering.course.code} offering`
                                    : `Delete ${offering.course.code} offering`
                                }
                                title={deleting ? "Deleting..." : "Delete"}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6b625c] transition hover:bg-red-50 hover:text-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            )}
                            
                            {offering.status === "INACTIVE" && (
                              <button
                                type="button"
                                onClick={() => void handleReactivate(offering)}
                                disabled={reactivatingId === offering.id}
                                className="ml-1 inline-flex h-8 items-center rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {reactivatingId === offering.id ? "Activating..." : "Reactivate"}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Description */}
                        {offering.description && (
                          <p className="mt-1.5 line-clamp-2 text-[13px] leading-5 text-[#625b55]">
                            {offering.description}
                          </p>
                        )}

                        {/* Details: icon + plain text, no labels */}
                        <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs text-[#4e4742]">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#241f1c]">
                            {offering.rateType === "FREE"
                              ? "Free"
                              : `${priceText(offering.rate, offering.currency, offering.rateType)} · ${formatRateType(offering.rateType)}`}
                          </span>

                          <span className="inline-flex items-center gap-1.5">
                            <ClockIcon className="h-3.5 w-3.5 text-[#8a817a]" />
                            {formatDuration(offering.sessionDurationMinutes)}
                          </span>

                          <span className="inline-flex items-center gap-1.5">
                            <UsersIcon className="h-3.5 w-3.5 text-[#8a817a]" />
                            {offering.sessionFormat === "GROUP"
                              ? `Group, ${offering.groupCapacity ?? "?"} seats`
                              : offering.sessionFormat === "BOTH"
                                ? `One-on-one or group, ${offering.groupCapacity ?? "?"} seats`
                                : "One-on-one"}
                          </span>

                          <span
                            className={`inline-flex items-center gap-1.5 font-medium ${statusTone(offering.status)}`}
                          >
                            <span
                              aria-hidden="true"
                              className="h-1.5 w-1.5 rounded-full bg-current"
                            />
                            {formatStatus(offering.status)}
                          </span>

                          <span
                            className={`inline-flex items-center gap-1.5 font-medium ${statusTone(offering.verificationStatus)}`}
                          >
                            <ShieldCheckIcon className="h-3.5 w-3.5" />
                            {formatStatus(offering.verificationStatus)}
                          </span>

                          {offering.isOutsideCurrentCurriculum && (
                            <span className="inline-flex items-center gap-1.5 font-medium text-[#7d1f2a]">
                              <BookIcon className="h-3.5 w-3.5" />
                              Outside curriculum
                            </span>
                          )}
                        </div>

                        {/* Custom pricing note */}
                        {offering.rateType === "CUSTOM" && offering.rateDetails && (
                          <p className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-[#6b625c]">
                            <InfoIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8a817a]" />
                            <span>{offering.rateDetails}</span>
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            {!loading && filteredOfferings.length > 0 && (
              <Pager
                page={offeringsWindow.page}
                totalPages={offeringsWindow.totalPages}
                start={offeringsWindow.start}
                end={offeringsWindow.end}
                total={filteredOfferings.length}
                onPage={setOfferingPage}
                className="border-t border-[#e2d9d0] bg-[#fcfbf9] px-4 py-2.5 sm:px-5"
              />
            )}
          </section>
        </div>
      </div>
      <ConfirmDialog
        open={confirmAction !== null}
        tone="danger"
        title="Delete this course?"
        message={
          confirmAction
            ? `Are you sure you want to delete your ${confirmAction.offering.course.code} offering? If students have already booked or requested it, it will be marked inactive instead so their records are kept. Otherwise it will be permanently removed.`
            : ""
        }
        confirmLabel="Delete"
        busyLabel="Deleting..."
        busy={deletingId !== null}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction?.type === "delete") void handleDelete(confirmAction.offering);
        }}
      />
    </main>
  );
}

"use client";

import { FormEvent, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ConfirmDialog from "@/components/ConfirmDialog";
import SelectSheet from "@/components/student/select-sheet";
import { readJsonStrict } from "@/lib/client/read-json";
import {
  BookIcon,
  CharacterCount,
  Field,
  inputClass,
  MAX_VISIBLE_COURSES,
  RateIcon,
  rateOptions,
  textareaClass,
  type Course,
  type Offering,
  type RateType,
} from "./shared";

export const LIST_HREF = "/student/academic-mate/offerings";

/**
 * The form for adding or editing one course offering. Pass `offering` to edit it, or null to add a new one.
 * On success it returns to the list, which shows a confirmation.
 */
export default function OfferingForm({ courses, offering }: { courses: Course[]; offering: Offering | null }) {
  const router = useRouter();
  const editingOffering = offering;
  const editingOfferingId = offering?.id ?? null;

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmSave, setConfirmSave] = useState(false);

  const [courseSearch, setCourseSearch] = useState("");
  const [courseListOpen, setCourseListOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const comboRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const deferredCourseSearch = useDeferredValue(courseSearch);
  const [selectedCourseId, setSelectedCourseId] = useState(offering?.course.id ?? "");
  const [title, setTitle] = useState(offering?.title ?? "");
  const [description, setDescription] = useState(offering?.description ?? "");
  const [rate, setRate] = useState(offering?.rate ?? "");
  const [rateType, setRateType] = useState<RateType>(offering?.rateType ?? "PER_SESSION");
  const [rateDetails, setRateDetails] = useState(offering?.rateDetails ?? "");
  const [sessionDurationMinutes, setSessionDurationMinutes] = useState(offering ? String(offering.sessionDurationMinutes) : "60");
  const [sessionFormat, setSessionFormat] = useState<Offering["sessionFormat"]>(offering?.sessionFormat ?? "ONE_ON_ONE");
  const [groupCapacity, setGroupCapacity] = useState(offering?.groupCapacity ? String(offering.groupCapacity) : "");

  const { matchedCourses, totalMatches } = useMemo(() => {
    const query = deferredCourseSearch.trim().toLowerCase();

    if (!query) {
      return {
        matchedCourses: courses.slice(0, MAX_VISIBLE_COURSES),
        totalMatches: courses.length,
      };
    }

    const compactQuery = query.replace(/\s+/g, "");
    const terms = query.split(/\s+/);
    const scored: { course: Course; score: number }[] = [];

    for (const course of courses) {
      const code = course.code.toLowerCase();
      const codeCompact = code.replace(/\s+/g, "");
      const name = course.name.toLowerCase();
      const haystack = `${code} ${codeCompact} ${name}`;

      if (!terms.every((term) => haystack.includes(term))) continue;

      let score = 3;
      if (code === query || codeCompact === compactQuery) score = 0;
      else if (code.startsWith(query) || codeCompact.startsWith(compactQuery))
        score = 1;
      else if (name.startsWith(query)) score = 2;

      scored.push({ course, score });
    }

    scored.sort(
      (a, b) => a.score - b.score || a.course.code.localeCompare(b.course.code),
    );

    return {
      matchedCourses: scored.slice(0, MAX_VISIBLE_COURSES).map((s) => s.course),
      totalMatches: scored.length,
    };
  }, [deferredCourseSearch, courses]);

  const selectedCourse = useMemo(
    () => courses.find((course) => course.id === selectedCourseId) ?? null,
    [courses, selectedCourseId],
  );

  useEffect(() => {
    function handlePointerDown(event: MouseEvent) {
      if (comboRef.current && !comboRef.current.contains(event.target as Node)) {
        setCourseListOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  useEffect(() => {
    if (!courseListOpen) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${highlightedIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [highlightedIndex, courseListOpen]);

  function selectCourse(course: Course) {
    setSelectedCourseId(course.id);
    setCourseSearch("");
    setCourseListOpen(false);
    setHighlightedIndex(0);
  }

  function handleCourseKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCourseListOpen(true);
      setHighlightedIndex((index) =>
        Math.min(index + 1, matchedCourses.length - 1),
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlightedIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      if (courseListOpen && matchedCourses[highlightedIndex]) {
        event.preventDefault(); // stops the form from submitting
        selectCourse(matchedCourses[highlightedIndex]);
      }
    } else if (event.key === "Escape") {
      setCourseListOpen(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement> | null, confirmed = false) {
    event?.preventDefault();

    setError("");

    if (!selectedCourseId) {
      setError("Select a course.");
      return;
    }

    if (rateType !== "FREE" && !rate.trim()) {
      setError("Enter a rate.");
      return;
    }

    if (rateType === "CUSTOM" && !rateDetails.trim()) {
      setError("Describe your custom pricing arrangement.");
      return;
    }

    const duration = Number(sessionDurationMinutes);

    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
      setError("Typical session length must be between 1 and 1440 minutes.");
      return;
    }

    const seats = Number(groupCapacity);
    if (sessionFormat !== "ONE_ON_ONE" && (!Number.isInteger(seats) || seats < 2 || seats > 50)) {
      setError("Set the number of seats in a group, from 2 to 50.");
      return;
    }

    if (editingOfferingId && !confirmed) {
      setConfirmSave(true);
      return;
    }

    setSaving(true);

    try {
      const isEditing = Boolean(editingOfferingId);
      const endpoint = isEditing
        ? `/api/student/academic-mate/offerings/${editingOfferingId}`
        : "/api/student/academic-mate/offerings";

      const response = await fetch(endpoint, {
        method: isEditing ? "PATCH" : "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          courseId: selectedCourseId,
          title: title.trim() || null,
          description: description.trim() || null,
          rate: rateType === "FREE" ? "0" : rate.trim(),
          currency: "ZMW",
          rateType,
          rateDetails: rateType === "CUSTOM" ? rateDetails.trim() : null,
          sessionDurationMinutes: duration,
          sessionFormat,
          groupCapacity: sessionFormat === "ONE_ON_ONE" ? null : seats,
        }),
      });

      const body = await readJsonStrict(response);

      if (!response.ok) {
        throw new Error(
          typeof body.error === "string"
            ? body.error
            : isEditing
              ? "Unable to update the offering."
              : "Unable to create the offering.",
        );
      }

      router.push(`${LIST_HREF}?saved=${isEditing ? "updated" : "added"}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save the offering.");
      setSaving(false);
      setConfirmSave(false);
    }
  }

  return (
    <>
      {error && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-3.5 text-sm text-red-800 shadow-sm"
        >
          <span>{error}</span>
        </div>
      )}

    <form onSubmit={handleSubmit} className="space-y-8">
      <section className="overflow-hidden rounded-2xl border border-[#e2d9d0] bg-white shadow-sm transition hover:shadow-md">
        <div className="border-b border-[#e2d9d0]/70 bg-[#faf8f6] px-6 py-4 sm:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7d1f2a]/10 text-[#7d1f2a]">
              <BookIcon className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#241f1c]">
                {editingOffering ? "Edit offering" : "Add an offering"}
              </h2>
              <p className="text-xs text-[#6b625c]">
                {editingOffering
                  ? "Update the course, pricing, or support details for this offering."
                  : "Choose a course and tell students how you provide academic support."}
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6 px-6 py-6 sm:px-8">
          <Field
            label="Course"
            description="Search by course code or name, then pick it from the list."
          >
            <div ref={comboRef} className="relative">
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
                  type="text"
                  role="combobox"
                  aria-expanded={courseListOpen}
                  aria-controls="course-listbox"
                  aria-autocomplete="list"
                  autoComplete="off"
                  value={courseSearch}
                  onChange={(event) => {
                    setCourseSearch(event.target.value);
                    setCourseListOpen(true);
                    setHighlightedIndex(0);
                  }}
                  onFocus={() => setCourseListOpen(true)}
                  onKeyDown={handleCourseKeyDown}
                  placeholder={`Search ${courses.length.toLocaleString()} courses by code or name`}
                  className={`${inputClass} pl-10`}
                />
              </div>

              {courseListOpen && (
                <div className="absolute z-20 mt-2 w-full overflow-hidden rounded-xl border border-[#d8cec5] bg-white shadow-lg">
                  {matchedCourses.length === 0 ? (
                    <div className="px-4 py-4 text-sm text-[#8a817a]">
                      No courses match &ldquo;{courseSearch.trim()}&rdquo;.
                    </div>
                  ) : (
                    <ul
                      id="course-listbox"
                      role="listbox"
                      ref={listRef}
                      className="max-h-64 overflow-y-auto"
                    >
                      {matchedCourses.map((course, index) => {
                        const selected = course.id === selectedCourseId;
                        const highlighted = index === highlightedIndex;

                        return (
                          <li
                            key={course.id}
                            role="option"
                            aria-selected={selected}
                            data-index={index}
                            onMouseEnter={() => setHighlightedIndex(index)}
                            onClick={() => selectCourse(course)}
                            className={`flex cursor-pointer items-center justify-between gap-3 border-b border-[#eee7df] px-4 py-3 last:border-b-0 ${
                              highlighted ? "bg-[#f6f1ec]" : "bg-white"
                            }`}
                          >
                            <div className="min-w-0">
                              <p
                                className={`text-sm font-semibold ${
                                  selected ? "text-[#7d1f2a]" : "text-[#302a26]"
                                }`}
                              >
                                {course.code}
                                {selected && (
                                  <span className="ml-2 text-[10px] font-bold uppercase tracking-wide">
                                    Selected
                                  </span>
                                )}
                              </p>
                              <p className="mt-0.5 truncate text-sm text-[#6b625c]">
                                {course.name}
                              </p>
                            </div>

                            <span
                              className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${
                                course.isCurrentCurriculum
                                  ? "bg-[#f1ece7] text-[#6b625c]"
                                  : "bg-[#7d1f2a]/10 text-[#7d1f2a]"
                              }`}
                            >
                              {course.isCurrentCurriculum
                                ? "Current curriculum"
                                : "Outside curriculum"}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  <div className="border-t border-[#eee7df] bg-[#faf8f6] px-4 py-2 text-[11px] font-medium text-[#8a817a]">
                    {totalMatches > MAX_VISIBLE_COURSES
                      ? `Showing the first ${MAX_VISIBLE_COURSES} of ${totalMatches.toLocaleString()} courses. Keep typing to narrow it down.`
                      : `${totalMatches.toLocaleString()} ${totalMatches === 1 ? "course" : "courses"}`}
                  </div>
                </div>
              )}
            </div>

            {selectedCourse && (
              <div className="mt-2 flex items-start gap-2 rounded-lg border border-[#e2d9d0] bg-[#faf8f6] px-3 py-1.5">
                <BookIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#7d1f2a]" />
                <p className="min-w-0 flex-1 break-words text-[13px] font-semibold leading-snug text-[#241f1c]">
                  {selectedCourse.code} · {selectedCourse.name}
                </p>
                {!selectedCourse.isCurrentCurriculum && (
                  <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200" title="This course is outside your current curriculum. You can still offer academic support for it.">
                    Outside curriculum
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedCourseId("")}
                  className="shrink-0 text-xs font-semibold text-[#7d1f2a] hover:underline"
                >
                  Clear
                </button>
              </div>
            )}
          </Field>

          <Field
            label="Offering title"
            description="A short title students can quickly understand."
          >
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={120}
              placeholder="e.g. Mobile Networks academic support"
              className={inputClass}
            />
            <CharacterCount value={title} max={120} />
          </Field>

          <Field
            label="Description"
            description="Explain the kind of academic support you provide."
          >
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={2000}
              rows={4}
              placeholder="Describe the topics, level, or type of support you provide."
              className={textareaClass}
            />
            <CharacterCount value={description} max={2000} />
          </Field>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#e2d9d0] bg-white shadow-sm transition hover:shadow-md">
        <div className="border-b border-[#e2d9d0]/70 bg-[#faf8f6] px-6 py-4 sm:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#7d1f2a]/10 text-[#7d1f2a]">
              <RateIcon className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#241f1c]">
                Pricing
              </h2>
              <p className="text-xs text-[#6b625c]">
                Choose how your rate is charged.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-6 px-6 py-6 sm:px-8">
          {rateType !== "FREE" && (
          <Field
            label="Amount"
            description="Enter the amount you charge for the pricing basis below."
          >
            <div className="flex items-stretch">
              <span className="inline-flex items-center rounded-l-xl border border-r-0 border-[#d8cec5] bg-[#faf8f6] px-4 text-sm font-bold text-[#7d1f2a]">
                ZMW
              </span>
              <input
                type="number"
                min="0"
                step="0.01"
                value={rate}
                onChange={(event) => setRate(event.target.value)}
                placeholder="250.00"
                className={`${inputClass} rounded-l-none`}
              />
            </div>
          </Field>
          )}

          <Field
            label="Pricing basis"
            description="Students will see this basis alongside your amount."
          >
            <div className="grid gap-2 sm:grid-cols-2">
              {rateOptions.map((option) => {
                const selected = rateType === option.value;

                return (
                  <label
                    key={option.value}
                    className={`cursor-pointer rounded-xl border p-4 transition-all ${
                      selected
                        ? "border-[#7d1f2a] bg-[#f6f1ec]/60 ring-1 ring-[#7d1f2a]"
                        : "border-[#e2d9d0] hover:border-[#cbbfb4] hover:bg-[#faf8f6]"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="rateType"
                        value={option.value}
                        checked={selected}
                        onChange={() => {
                          // A free offering stores 0, so don't carry that over as the amount of a paid basis.
                          if (rateType === "FREE" && option.value !== "FREE") setRate("");
                          setRateType(option.value);
                        }}
                        className="mt-0.5 h-4 w-4 accent-[#7d1f2a]"
                      />
                      <span>
                        <span className="block text-sm font-semibold text-[#241f1c]">
                          {option.label}
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-[#6b625c]">
                          {option.description}
                        </span>
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          </Field>

          {rateType === "CUSTOM" && (
            <Field
              label="Custom pricing details"
              description="Make the arrangement clear to students."
            >
              <textarea
                value={rateDetails}
                onChange={(event) => setRateDetails(event.target.value)}
                maxLength={300}
                rows={3}
                placeholder="e.g. ZMW 250 covers two 90-minute group sessions each week."
                className={textareaClass}
              />
              <CharacterCount value={rateDetails} max={300} />
            </Field>
          )}

          <Field
            label="Session type"
            description="One-on-one gives each student the time slot to themselves. Group lets several students share a slot, up to the seats you set."
          >
            <SelectSheet
              label="Session type"
              value={sessionFormat}
              onChange={(value) => setSessionFormat(value === "GROUP" || value === "BOTH" ? value : "ONE_ON_ONE")}
              options={[
                { value: "ONE_ON_ONE", label: "One-on-one only" },
                { value: "GROUP", label: "Group only" },
                { value: "BOTH", label: "One-on-one or group" },
              ]}
              className={inputClass}
            />
          </Field>

          {sessionFormat !== "ONE_ON_ONE" && (
            <Field
              label="Seats in a group"
              description="Most students that can join one session. Pending requests do not use a seat. A recurring booking keeps its seat in every session until it ends."
            >
              <input
                type="number"
                inputMode="numeric"
                min={2}
                max={50}
                value={groupCapacity}
                onChange={(event) => setGroupCapacity(event.target.value)}
                placeholder="e.g. 6"
                className={inputClass}
              />
            </Field>
          )}

          <Field
            label="Session Duration"
            description="This is separate from your pricing basis and is used only as a guide for students and future scheduling."
          >
            <SelectSheet
              label="Session duration"
              value={sessionDurationMinutes}
              onChange={setSessionDurationMinutes}
              options={[
                { value: "30", label: "30 minutes" },
                { value: "45", label: "45 minutes" },
                { value: "60", label: "1 hour" },
                { value: "90", label: "1 hour 30 minutes" },
                { value: "120", label: "2 hours" },
                { value: "180", label: "3 hours" },
              ]}
              className={inputClass}
            />
          </Field>
        </div>
      </section>

      <div className="flex flex-col-reverse items-stretch gap-3 pt-2 sm:flex-row sm:items-center sm:justify-end">
        <Link
          href={LIST_HREF}
          aria-disabled={saving}
          className="inline-flex items-center justify-center rounded-xl border border-[#d8cec5] bg-white px-5 py-2.5 text-sm font-semibold text-[#4e4742] shadow-sm transition hover:bg-[#f6f1ec] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/20"
        >
          Cancel
        </Link>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#7d1f2a] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#681923] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/40 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving && (
            <svg
              className="h-4 w-4 animate-spin text-white"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
          )}
          {saving
            ? editingOffering
              ? "Saving..."
              : "Adding..."
            : editingOffering
              ? "Save changes"
              : "Add offering"}
        </button>
      </div>
    </form>

      <ConfirmDialog
        open={confirmSave}
        tone="warning"
        title="Save changes to this offering?"
        message="Editing this course affects what students see, including students who have already booked. Are you sure you want to save these changes?"
        confirmLabel="Save changes"
        busyLabel="Saving..."
        busy={saving}
        onCancel={() => setConfirmSave(false)}
        onConfirm={() => void handleSubmit(null, true)}
      />
    </>
  );
}

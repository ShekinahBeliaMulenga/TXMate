"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { MAX_YEARS_EXPERIENCE, clampYears } from "@/lib/academic-mate-credentials";
import EntryDialog from "@/components/student/mate-profile-form/entry-dialog";
import EntryList from "@/components/student/mate-profile-form/entry-list";
import { QUALIFICATION, ROLE } from "@/components/student/mate-profile-form/entry-config";
import { CharacterCount, Field, HeadlineGuide, Section, StatusBadge, Summary, Svg, inputClass, textareaClass } from "@/components/student/mate-profile-form/form-ui";
import { EditTabs, Stepper } from "@/components/student/mate-profile-form/progress";
import { ProfilePreview, StrengthBar, buildChecks } from "@/components/student/mate-profile-form/preview";
import { STEPS, buildPayload, readBody, str, upsert, visibilityOptions, type AcademicMate, type ExperienceRow, type FormValues, type ProfileVisibility, type QualificationRow } from "@/components/student/mate-profile-form/types";

/** The add/edit pop-up that is open, if any. */
type Dialog = { kind: "role"; row: ExperienceRow; isNew: boolean } | { kind: "qualification"; row: QualificationRow; isNew: boolean } | null;

export default function AcademicMatePage() {
  const [academicMate, setAcademicMate] = useState<AcademicMate | null>(null);
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [teachingExperience, setTeachingExperience] = useState("");
  const [yearsExperience, setYearsExperience] = useState("");
  const [profileVisibility, setProfileVisibility] = useState<ProfileVisibility>("PUBLIC");
  const [qualifications, setQualifications] = useState<QualificationRow[]>([]);
  const [experiences, setExperiences] = useState<ExperienceRow[]>([]);
  const [baseline, setBaseline] = useState("");
  const [justCreated, setJustCreated] = useState(false);
  const [step, setStep] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [headlineError, setHeadlineError] = useState("");
  const [success, setSuccess] = useState("");
  const rowKey = useRef(0);
  const formRef = useRef<HTMLFormElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const nextKey = useCallback(() => `row-${++rowKey.current}`, []);
  const isEditing = academicMate !== null;

  const addRole = () => setDialog({ kind: "role", row: ROLE.blank(nextKey()), isNew: true });
  const addQualification = () => setDialog({ kind: "qualification", row: QUALIFICATION.blank(nextKey()), isNew: true });

  /** Copies a profile from the server into the form. Related lists are only replaced when the server sent them. */
  const fillForm = useCallback((mate: AcademicMate) => {
    const quals = Array.isArray(mate.qualifications) ? mate.qualifications.map((q) => ({ key: nextKey(), name: q.name, issuer: q.issuer ?? "", year: str(q.year), credentialUrl: q.credentialUrl ?? "" })) : null;
    const roles = Array.isArray(mate.experiences) ? mate.experiences.map((e) => ({ key: nextKey(), title: e.title, organisation: e.organisation ?? "", description: e.description ?? "", startYear: str(e.startYear), endYear: str(e.endYear) })) : null;
    const values: FormValues = { headline: mate.headline ?? "", bio: mate.bio ?? "", teachingExperience: mate.teachingExperience ?? "", yearsExperience: str(mate.yearsExperience), profileVisibility: mate.profileVisibility, qualifications: quals ?? [], experiences: roles ?? [] };
    setAcademicMate(mate);
    setHeadline(values.headline);
    setBio(values.bio);
    setTeachingExperience(values.teachingExperience);
    setYearsExperience(values.yearsExperience);
    setProfileVisibility(values.profileVisibility);
    if (quals) setQualifications(quals);
    if (roles) setExperiences(roles);
    // What the server holds now: "Save changes" only appears once the form differs from this.
    setBaseline(JSON.stringify(buildPayload(values)));
  }, [nextKey]);

  useEffect(() => {
    let cancelled = false;
    async function loadAcademicMate() {
      try {
        setLoading(true);
        setLoadFailed(false);
        setError("");
        const response = await fetch("/api/student/academic-mate", { method: "GET", headers: { Accept: "application/json" }, cache: "no-store" });
        const data = await readBody(response);
        if (cancelled) return;
        // No profile yet: show the "Become an Academic Mate" form.
        if (response.status === 404) { setAcademicMate(null); return; }
        if (!response.ok) throw new Error(data?.error || "Unable to load your Academic Mate profile.");
        const mate = data?.academicMate ?? null;
        if (mate) fillForm(mate); else setAcademicMate(null);
      } catch (err) {
        if (cancelled) return;
        // A failed load is not the same as "no profile", so don't show the create form.
        setLoadFailed(true);
        setError(err instanceof Error ? err.message : "Unable to load your Academic Mate profile.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadAcademicMate();
    return () => { cancelled = true; };
  }, [reloadKey, fillForm]);

  // Brings the message into view (the buttons are far from the banners) and lets success messages fade away.
  useEffect(() => {
    if (!error && !success) return;
    feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    if (!success) return;
    const timer = window.setTimeout(() => setSuccess(""), 8000);
    return () => window.clearTimeout(timer);
  }, [error, success]);

  /** The first field in a step that breaks its own rules (min, max, url...), using the browser's checks. */
  function firstInvalid(n: number) {
    const sections = formRef.current?.querySelectorAll(`[data-step="${n}"]`) ?? [];
    for (const section of Array.from(sections)) {
      for (const control of Array.from(section.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea"))) {
        if (!control.checkValidity()) return control;
      }
    }
    return null;
  }

  /**
   * Checks one step, or every step when none is given. On a problem it jumps to that step and points at the field.
   * Fields on earlier steps stay mounted but hidden, so the browser alone could block a submit without saying why.
   */
  function validate(only?: number): boolean {
    for (const n of only === undefined ? STEPS.map((_, i) => i) : [only]) {
      if (n === 0 && !isEditing && !headline.trim()) {
        setHeadlineError("Add a short headline so students know what you can help with.");
        setStep(0);
        window.setTimeout(() => document.getElementById("am-headline")?.focus(), 0);
        return false;
      }
      const invalid = firstInvalid(n);
      if (invalid) {
        setStep(n);
        window.setTimeout(() => invalid.reportValidity(), 0);
        return false;
      }
    }
    return true;
  }

  const formValues: FormValues = { headline, bio, teachingExperience, yearsExperience, profileVisibility, qualifications, experiences };
  const profilePayload = () => buildPayload(formValues);
  /** True when an existing profile has edits that are not saved yet. */
  const dirty = isEditing && JSON.stringify(profilePayload()) !== baseline;

  // Warn before the tab is closed or reloaded with unsaved edits.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /** Moves the create flow forward after checking the current step. */
  function goNext() {
    setError("");
    if (!validate(step)) return;
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
    focusStepHeading();
  }

  function goBack() {
    setError("");
    setStep((current) => Math.max(current - 1, 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
    focusStepHeading();
  }

  /** A finished step can be reopened from the stepper or the review. Entered answers are kept. */
  function goTo(n: number) {
    if (isEditing || n >= step) return;
    setError("");
    setStep(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
    focusStepHeading();
  }

  /** Moves keyboard and screen-reader focus to the new step's heading. */
  function focusStepHeading() {
    window.setTimeout(() => formRef.current?.querySelector<HTMLElement>("[data-step]:not([hidden]) h2")?.focus({ preventScroll: true }), 0);
  }

  /** From the strength checklist: reopen that step while creating, or scroll to that section while editing. */
  function jump(n: number) {
    if (isEditing) { setError(""); setStep(n); window.scrollTo({ top: 0, behavior: "smooth" }); focusStepHeading(); }
    else goTo(n);
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Pressing Enter (or Next) on an earlier step moves on instead of submitting half a profile.
    if (step < STEPS.length - 1) { goNext(); return; }
    setError("");
    setSuccess("");
    if (!validate()) return;
    setCreating(true);
    try {
      const response = await fetch("/api/student/academic-mate", { method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify(profilePayload()) });
      const data = await readBody(response);
      // The profile already exists (for example it was created in another tab): reload to show the edit form.
      if (response.status === 409) {
        setSuccess("You already have an Academic Mate profile. Showing it now.");
        setReloadKey((key) => key + 1);
        return;
      }
      if (!response.ok) throw new Error(data?.error || "Unable to create your Academic Mate profile.");
      if (!data?.academicMate) throw new Error("The server returned an invalid response.");
      fillForm(data.academicMate);
      setStep(0);
      setJustCreated(true);
      setSuccess("Your Academic Mate profile has been created.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create your Academic Mate profile.");
    } finally {
      setCreating(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dirty) return; // Enter pressed with nothing to save
    setError("");
    setSuccess("");
    if (!validate()) return;
    setSaving(true);
    try {
      const response = await fetch("/api/student/academic-mate", { method: "PATCH", headers: { Accept: "application/json", "Content-Type": "application/json" }, body: JSON.stringify(profilePayload()) });
      const data = await readBody(response);
      if (!response.ok) throw new Error(data?.error || "Unable to save your Academic Mate profile.");
      if (!data?.academicMate) throw new Error("The server returned an invalid response.");
      fillForm(data.academicMate); // show what the server actually stored
      setJustCreated(false);
      setSuccess("Your Academic Mate profile has been updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save your Academic Mate profile.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f4f1ed] text-[#241f1c]">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="h-4 w-32 animate-pulse rounded bg-[#e2d9d0]" />
          <div className="mt-8 space-y-3">
            <div className="h-8 w-64 animate-pulse rounded-md bg-[#e2d9d0]" />
            <div className="h-4 w-96 max-w-full animate-pulse rounded bg-[#e2d9d0]" />
          </div>
          <div className="mt-8 h-80 animate-pulse rounded-xl bg-white ring-1 ring-[#e6ddd5]" />
        </div>
      </main>
    );
  }

  if (loadFailed) {
    return (
      <main className="min-h-screen bg-[#f4f1ed] antialiased">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
          <div role="alert" className="rounded-2xl border border-red-200 bg-white px-6 py-10 text-center shadow-sm">
            <h1 className="text-lg font-bold text-[#241f1c]">We couldn&apos;t load your profile</h1>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#625b55]">{error}</p>
            <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="mt-5 rounded-xl bg-[#7d1f2a] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#681923] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/40">Try again</button>
          </div>
        </div>
      </main>
    );
  }

  /** One section at a time, so there is only one thing to read and do. */
  const show = (n: number) => step === n;
  const isLastStep = step === STEPS.length - 1;
  const busy = creating || saving;
  const checks = buildChecks({ headline, bio, teachingExperience, yearsExperience, experiences, qualifications });
  const score = checks.filter((c) => c.done).length;
  const secondary = "rounded-lg border border-[#d8cec5] bg-white px-4 py-2 text-sm font-semibold text-[#4e4742] transition hover:bg-[#faf8f6]";
  const primary = "inline-flex items-center justify-center rounded-lg bg-[#7d1f2a] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#681923] focus:outline-none focus:ring-2 focus:ring-[#7d1f2a]/40";

  return (
    <main className="min-h-screen bg-[#f4f1ed] antialiased">
      <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 lg:px-8">
        <header className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-[#241f1c] sm:text-2xl">{isEditing ? "Academic Mate profile" : "Become an Academic Mate"}</h1>
            <p className="mt-0.5 text-sm text-[#756b65]">
              {isEditing ? "What students see when they look at your academic support." : "Offer academic support to other students through TXMate."}
            </p>
          </div>
          {isEditing && (
            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <StatusBadge label="Status" value={academicMate.status} />
              <StatusBadge label="Verification" value={academicMate.verificationStatus} />
            </div>
          )}
        </header>

        <div className="mb-6 lg:hidden"><StrengthBar score={score} total={checks.length} /></div>

        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start lg:gap-8">
        <div className="min-w-0">
        <div ref={feedbackRef}>
          {error && (
            <div className="mb-4 flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800" role="alert">
              <Svg className="h-5 w-5 shrink-0 text-red-600" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="mb-4 flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800" role="status">
              <Svg className="h-5 w-5 shrink-0 text-emerald-600" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              <span>{success}</span>
            </div>
          )}
        </div>

        {justCreated && (
          <section className="mb-4 rounded-xl bg-[#f3ebe6] px-4 py-3.5">
            <h2 className="text-sm font-semibold text-[#241f1c]">Next steps</h2>
            <p className="mt-0.5 text-xs text-[#6b625c]">Students can find you once you have a course to offer. Verification builds trust.</p>
            <ul className="mt-2 divide-y divide-[#e4d8d0]">
              {[
                { href: "/student/academic-mate/offerings", title: "Add the courses you teach", text: "Set your rate and session length." },
                { href: "/student/academic-mate/availability", title: "Set your availability", text: "Choose when students can book you." },
                { href: "/student/academic-mate/verification", title: "Get verified", text: "Upload your documents for review." },
              ].map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="flex items-center justify-between gap-3 py-2 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/30">
                    <span className="min-w-0"><span className="block font-semibold text-[#241f1c]">{item.title}</span><span className="block text-xs text-[#6b625c]">{item.text}</span></span>
                    <span aria-hidden="true" className="text-[#7d1f2a]">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!isEditing ? <Stepper steps={STEPS} current={step} onJump={goTo} /> : <EditTabs current={step} onSelect={jump} counts={[0, experiences.filter((e) => e.title.trim()).length, qualifications.filter((q) => q.name.trim()).length, 0]} />}

        {/* noValidate: the checks run in validate(), so a problem on a hidden step is never silent. */}
        <form ref={formRef} noValidate onSubmit={isEditing ? handleSave : handleCreate} className="space-y-6">
          <div className="overflow-hidden rounded-xl border border-[#e6ddd5] bg-white">
          <Section step={0} hidden={!show(0)} title="About your academic support" description="Provide details about your expertise and what you can help students with.">
            <Field id="am-headline" label="Headline" description="Shown in search results. Say what you teach, why students can trust you, and what sets you apart.">
              <input id="am-headline" aria-describedby="am-headline-desc" aria-invalid={headlineError ? true : undefined} type="text" value={headline} onChange={(e) => { setHeadline(e.target.value); setHeadlineError(""); }} maxLength={120} placeholder="e.g. Final-year CS student helping first-years master programming" className={`${inputClass} ${headlineError ? "border-red-400 focus:border-red-500 focus:ring-red-200" : ""}`} />
              {headlineError && <p role="alert" className="mt-1 text-xs font-medium text-red-700">{headlineError}</p>}
              <HeadlineGuide length={headline.trim().length} count={headline.length} />
            </Field>
            <Field id="am-bio" label="Bio" description="Introduce yourself, how you teach and how you help students reach their goals. Keep contact details out.">
              <textarea id="am-bio" aria-describedby="am-bio-desc" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={1000} rows={4} placeholder="Describe your academic background and the kind of support you provide." className={textareaClass} />
              <CharacterCount value={bio} max={1000} />
            </Field>
          </Section>

          <Section step={1} hidden={!show(1)} title="Your experience" description="Tutoring, mentoring or peer-support background. Everything here is optional.">
            <Field id="am-teaching" label="Teaching experience" description="Describe relevant tutoring, mentoring, teaching, or peer-support experience.">
              <textarea id="am-teaching" aria-describedby="am-teaching-desc" value={teachingExperience} onChange={(e) => setTeachingExperience(e.target.value)} maxLength={1000} rows={4} placeholder="List any formal or informal relevant experience." className={textareaClass} />
              <CharacterCount value={teachingExperience} max={1000} />
            </Field>
            <Field id="am-years" label="Years of experience" description={`Total years of relevant teaching or academic support experience, up to ${MAX_YEARS_EXPERIENCE}.`}>
              <div className="relative max-w-[12rem]">
                <input id="am-years" aria-describedby="am-years-desc" type="number" inputMode="numeric" min={0} max={MAX_YEARS_EXPERIENCE} step={1} value={yearsExperience} onChange={(e) => setYearsExperience(clampYears(e.target.value))} placeholder="0" className={`${inputClass} pr-14`} />
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-4"><span className="text-xs font-semibold text-[#8a817a]">years</span></div>
              </div>
            </Field>
          </Section>

          {/* Roles sit next to the experience text so both show on the same step. */}
          <Section step={1} divided hidden={!show(1)} title="Roles and positions" description="Tutoring, teaching, mentoring or relevant work. Optional, up to 10." bodyClass="space-y-4">
            <EntryList
              config={ROLE} rows={experiences} addLabel="Add a role" empty="No roles yet. Peer tutoring, class representative roles or teaching assistant work all count."
              onAdd={addRole} onEdit={(row) => setDialog({ kind: "role", row, isNew: false })} onRemove={(key) => setExperiences((rows) => rows.filter((r) => r.key !== key))}
            />
          </Section>

          <Section step={2} hidden={!show(2)} title="Qualifications" description="Degrees, certificates and results that show students what you know. Optional, up to 10." bodyClass="space-y-4">
            <EntryList
              config={QUALIFICATION} rows={qualifications} addLabel="Add a qualification" empty="No qualifications yet. A degree, diploma or a strong grade in a course you teach all count."
              onAdd={addQualification} onEdit={(row) => setDialog({ kind: "qualification", row, isNew: false })} onRemove={(key) => setQualifications((rows) => rows.filter((r) => r.key !== key))}
            />
          </Section>

          <Section step={3} hidden={!show(3)} title="Profile visibility" description="Control who can discover your Academic Mate profile." bodyClass="" as="fieldset">
            <legend className="sr-only">Profile visibility</legend>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#f1ebe6] p-1">
              {visibilityOptions.map((option) => {
                const isSelected = profileVisibility === option.value;
                return (
                  <label key={option.value} className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-2 text-[11px] font-semibold leading-4 transition focus-within:ring-2 focus-within:ring-[#7d1f2a]/40 ${isSelected ? "bg-white text-[#7d1f2a] shadow-sm" : "text-[#625954] hover:text-[#241f1c]"}`}>
                    <input type="radio" name="profileVisibility" value={option.value} checked={isSelected} onChange={() => setProfileVisibility(option.value)} className="sr-only" />
                    <Svg className="h-5 w-5" d={option.icon} />
                    {option.label}
                  </label>
                );
              })}
            </div>
            <p className="mt-2.5 text-xs leading-5 text-[#6b625c]" aria-live="polite">{visibilityOptions.find((o) => o.value === profileVisibility)?.description}</p>
          </Section>

          {!isEditing && step === 3 && (
            <section className="border-t border-[#eee6df] bg-[#faf8f6] px-5 py-6 sm:px-8">
              <h2 className="text-sm font-semibold text-[#241f1c]">Review your profile</h2>
              <dl className="mt-4 space-y-4 text-sm">
                <Summary label="Headline" onEdit={() => goTo(0)} className="break-words">{headline.trim() || "—"}</Summary>
                <Summary label="Bio" onEdit={() => goTo(0)} className="line-clamp-3 break-words">{bio.trim() || "Not added"}</Summary>
                <Summary label="Experience" onEdit={() => goTo(1)}>{yearsExperience.trim() ? `${yearsExperience} years` : "Years not added"} · {experiences.filter((e) => e.title.trim()).length} role(s){teachingExperience.trim() ? " · teaching experience added" : ""}</Summary>
                <Summary label="Qualifications" onEdit={() => goTo(2)}>{qualifications.filter((q) => q.name.trim()).length} added</Summary>
                <Summary label="Visibility">{visibilityOptions.find((o) => o.value === profileVisibility)?.label}</Summary>
              </dl>
              <p className="mt-3 text-xs text-[#6b625c]">You can edit everything later, and verify your documents after creating the profile.</p>
            </section>
          )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pb-6">
            <div>
              {step > 0 && (
                <button type="button" onClick={() => isEditing ? jump(step - 1) : goBack()} className={secondary}>
                  Previous
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              {isEditing && !isLastStep && (
                <button type="button" onClick={() => jump(step + 1)} className={secondary}>
                  Next
                </button>
              )}

              {!isEditing && !isLastStep && (
                <button key="next" type="submit" className={primary}>Next</button>
              )}

              {(isEditing ? dirty : isLastStep) && (
                <button key="submit" type="submit" disabled={busy}
                  className={`${primary} gap-2 disabled:cursor-not-allowed disabled:opacity-60 ${isEditing ? "tx-pop" : ""}`}>
                  {busy && <svg className="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l-2.647z" />
                  </svg>}
                  {creating ? "Creating..." : saving ? "Saving..." : isEditing ? "Save changes" : "Create profile"}
                </button>
              )}
            </div>
          </div>
        </form>
        </div>

        <aside aria-label="Profile preview" className="mt-6 hidden lg:sticky lg:top-20 lg:mt-0 lg:block">
          <ProfilePreview
            headline={headline.trim()} bio={bio.trim()} years={yearsExperience.trim()} visibility={visibilityOptions.find((o) => o.value === profileVisibility)?.label ?? ""}
            qualifications={qualifications.map((q) => q.name.trim()).filter(Boolean)} roles={experiences.map((e) => e.title.trim()).filter(Boolean)}
            checks={checks} score={score} onJump={jump}
          />
        </aside>
        </div>
      </div>

      {dialog?.kind === "role" && <EntryDialog config={ROLE} initial={dialog.row} isNew={dialog.isNew} onClose={() => setDialog(null)} onSave={(row) => { setExperiences((rows) => upsert(rows, row)); setDialog(null); }} />}
      {dialog?.kind === "qualification" && <EntryDialog config={QUALIFICATION} initial={dialog.row} isNew={dialog.isNew} onClose={() => setDialog(null)} onSave={(row) => { setQualifications((rows) => upsert(rows, row)); setDialog(null); }} />}
    </main>
  );
}

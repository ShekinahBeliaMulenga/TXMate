"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { UniversityYears, AcademicYearRow } from "@/lib/admin/academic-years";
import { suggestYearName } from "@/lib/admin/academic-year-rules";
import { GhostButton, PrimaryButton, TextField } from "./admin-controls";
import { Badge, EmptyState, Panel } from "./admin-ui";
import { sendJson } from "./api-client";

type Notice = { ok: boolean; message: string } | null;

function Message({ notice }: { notice: Notice }) {
  return notice ? <p role={notice.ok ? "status" : "alert"} className={`text-[13px] ${notice.ok ? "text-[#28633b]" : "text-[#a3262a]"}`}>{notice.message}</p> : null;
}

function YearRow({ year, onChanged }: { year: AcademicYearRow; onChanged: () => void }) {
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [name, setName] = useState(year.name);
  const [startDate, setStartDate] = useState(year.startDate);
  const [endDate, setEndDate] = useState(year.endDate);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  async function run(body: Record<string, unknown>, after: () => void) {
    setBusy(true);
    setNotice(null);
    const outcome = await sendJson("/api/admin/academic-years", "PATCH", { yearId: year.id, ...body });
    setBusy(false);
    setNotice({ ok: outcome.ok, message: outcome.message });
    if (outcome.ok) {
      after();
      onChanged();
    }
  }

  return (
    <li className="px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold text-[#1f1a17]">{year.name}</p>
          <p className="mt-0.5 text-[13px] text-[#6b635d]">{year.startDate} to {year.endDate} · {year.students} {year.students === 1 ? "course enrolment" : "course enrolments"}</p>
        </div>
        {year.isCurrent ? <Badge tone="success">Current year</Badge> : null}
      </div>

      {editing ? (
        <form className="mt-3 grid gap-3 sm:grid-cols-3" onSubmit={(event) => { event.preventDefault(); void run({ name, startDate, endDate }, () => setEditing(false)); }}>
          <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} maxLength={40} required />
          <TextField label="Starts" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required />
          <TextField label="Ends" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} required />
          <div className="flex gap-2 sm:col-span-3">
            <PrimaryButton type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</PrimaryButton>
            <GhostButton type="button" onClick={() => { setEditing(false); setName(year.name); setStartDate(year.startDate); setEndDate(year.endDate); setNotice(null); }}>Cancel</GhostButton>
          </div>
        </form>
      ) : asking ? (
        <div className="mt-3 rounded-md border border-[#e4d0bb] bg-[#faf6ee] p-3 text-[13px] text-[#3a332f]">
          <p>Make {year.name} the current year? New students will be placed in it from now on. Students already enrolled keep the year they signed up in.</p>
          <div className="mt-2 flex gap-2">
            <PrimaryButton type="button" disabled={busy} onClick={() => void run({ setCurrent: true }, () => setAsking(false))}>{busy ? "Saving…" : `Make ${year.name} current`}</PrimaryButton>
            <GhostButton type="button" onClick={() => setAsking(false)}>Cancel</GhostButton>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {!year.isCurrent ? <GhostButton type="button" onClick={() => { setAsking(true); setNotice(null); }}>Make current</GhostButton> : null}
          <GhostButton type="button" onClick={() => { setEditing(true); setNotice(null); }}>Edit</GhostButton>
        </div>
      )}
      <div className="mt-2"><Message notice={notice} /></div>
    </li>
  );
}

export default function AcademicYearsManager({ university }: { university: UniversityYears }) {
  const router = useRouter();
  const hasCurrent = university.years.some((year) => year.isCurrent);
  const [name, setName] = useState("");
  const [nameEdited, setNameEdited] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [makeCurrent, setMakeCurrent] = useState(!hasCurrent);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  function changeDates(nextStart: string, nextEnd: string) {
    setStartDate(nextStart);
    setEndDate(nextEnd);
    // Offer a name from the dates until the person types their own.
    if (!nameEdited) setName(suggestYearName(nextStart, nextEnd));
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    const outcome = await sendJson("/api/admin/academic-years", "POST", { universityId: university.id, name, startDate, endDate, makeCurrent });
    setBusy(false);
    setNotice({ ok: outcome.ok, message: outcome.message });
    if (outcome.ok) {
      setName("");
      setNameEdited(false);
      setStartDate("");
      setEndDate("");
      setMakeCurrent(false);
      router.refresh();
    }
  }

  return (
    <div className="space-y-4">
      {!hasCurrent ? (
        <p role="alert" className="rounded-md border border-[#e6c9c4] bg-[#fdf1ef] px-4 py-3 text-[13px] text-[#8a2a22]">
          {university.name} has no current academic year, so students cannot finish signing up. Add one below and mark it as current.
        </p>
      ) : null}

      <Panel title={`Add an academic year for ${university.name}`}>
        <form onSubmit={add} className="grid gap-3 p-4 sm:grid-cols-3">
          <TextField label="Starts" type="date" value={startDate} onChange={(event) => changeDates(event.target.value, endDate)} required />
          <TextField label="Ends" type="date" value={endDate} onChange={(event) => changeDates(startDate, event.target.value)} required />
          <TextField label="Name" hint="For example 2027 or 2026/2027." value={name} onChange={(event) => { setName(event.target.value); setNameEdited(true); }} maxLength={40} required />
          <label className="flex items-center gap-2 text-[13px] text-[#3a332f] sm:col-span-3">
            <input type="checkbox" checked={makeCurrent} onChange={(event) => setMakeCurrent(event.target.checked)} className="h-4 w-4 accent-[#7d1f2a]" />
            Make this the current year{hasCurrent ? " (the present current year stops being current)" : ""}
          </label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
            <PrimaryButton type="submit" disabled={busy}>{busy ? "Adding…" : "Add academic year"}</PrimaryButton>
            <Message notice={notice} />
          </div>
        </form>
      </Panel>

      <Panel title="Academic years">
        {university.years.length === 0 ? (
          <EmptyState icon="calendar" title="No academic years yet" hint="Add the first one above." />
        ) : (
          <ul className="divide-y divide-[#eee8e2]">
            {university.years.map((year) => <YearRow key={year.id} year={year} onChanged={() => router.refresh()} />)}
          </ul>
        )}
      </Panel>
    </div>
  );
}

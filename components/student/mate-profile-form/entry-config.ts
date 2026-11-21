import type { ExperienceRow, QualificationRow } from "./types";

/** One input in the add/edit pop-up. `name` is a field of the row it edits. */
export type FieldDef<T> = {
  name: Exclude<keyof T, "key"> & string;
  label: string;
  type: "text" | "number" | "url" | "textarea";
  placeholder?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  required?: boolean;
  /** Spans both columns. */
  wide?: boolean;
};

/** Everything the pop-up and the list need to handle one kind of entry (a role, a qualification). */
export type EntryConfig<T extends { key: string }> = {
  noun: string;
  fields: (thisYear: number) => FieldDef<T>[];
  blank: (key: string) => T;
  title: (row: T) => string;
  subtitle: (row: T) => string;
  /** A problem that spans several fields, or null when the entry is fine. */
  problem?: (row: T) => string | null;
};

const join = (...parts: string[]) => parts.map((p) => p.trim()).filter(Boolean).join(" · ");

export const ROLE: EntryConfig<ExperienceRow> = {
  noun: "role",
  fields: (year) => [
    { name: "title", label: "Role", type: "text", placeholder: "e.g. Peer tutor", maxLength: 120, required: true, wide: true },
    { name: "organisation", label: "Where", type: "text", placeholder: "e.g. School of Natural Sciences", maxLength: 120, wide: true },
    { name: "startYear", label: "From (year)", type: "number", placeholder: "e.g. 2023", min: 1950, max: year },
    { name: "endYear", label: "To (year)", type: "number", placeholder: "Leave empty if current", min: 1950, max: year },
    { name: "description", label: "What you did (optional)", type: "textarea", placeholder: "A sentence or two about your role.", maxLength: 500, wide: true },
  ],
  blank: (key) => ({ key, title: "", organisation: "", description: "", startYear: "", endYear: "" }),
  title: (r) => r.title.trim() || "Untitled role",
  subtitle: (r) => join(r.organisation, r.startYear.trim() ? `${r.startYear.trim()} – ${r.endYear.trim() || "Present"}` : ""),
  problem: (r) => {
    const start = r.startYear.trim();
    const end = r.endYear.trim();
    if (end && !start) return "Add the year you started, or clear the end year.";
    if (start && end && Number(end) < Number(start)) return "The end year can't be before the start year.";
    return null;
  },
};

export const QUALIFICATION: EntryConfig<QualificationRow> = {
  noun: "qualification",
  fields: (year) => [
    { name: "name", label: "Qualification", type: "text", placeholder: "e.g. BSc Computer Science (in progress)", maxLength: 120, required: true, wide: true },
    { name: "issuer", label: "Awarded by", type: "text", placeholder: "e.g. University of Zambia", maxLength: 120 },
    { name: "year", label: "Year (or expected year)", type: "number", placeholder: "e.g. 2025", min: 1950, max: year + 6 },
    { name: "credentialUrl", label: "Link to certificate (optional)", type: "url", placeholder: "https://", maxLength: 300, wide: true },
  ],
  blank: (key) => ({ key, name: "", issuer: "", year: "", credentialUrl: "" }),
  title: (r) => r.name.trim() || "Untitled qualification",
  subtitle: (r) => join(r.issuer, r.year),
};

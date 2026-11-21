"use client";

import type { CSSProperties } from "react";

export function Svg({ className, d }: { className: string; d: string }) {
  return <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d={d} /></svg>;
}

/** A form section: a plain heading, then its fields. Sections share one panel and are separated by a hairline. `as="fieldset"` makes the body a fieldset (used for the radio group). */
export function Section({ step, hidden, divided, title, description, children, as, bodyClass = "space-y-6" }: { step: number; hidden?: boolean; divided?: boolean; title: string; description: string; children: React.ReactNode; as?: "fieldset"; bodyClass?: string }) {
  const Body = as ?? "div";
  return (
    <section data-step={step} hidden={hidden} style={{ "--i": step } as CSSProperties} className={`tx-rise px-5 py-6 sm:px-8 sm:py-7 ${divided && step > 0 ? "border-t border-[#eee6df]" : ""}`}>
      <div className="mb-5">
        <h2 tabIndex={-1} className="text-base font-semibold tracking-tight text-[#241f1c] outline-none">{title}</h2>
        <p className="mt-1 text-[13px] leading-5 text-[#756b65]">{description}</p>
      </div>
      <Body className={`min-w-0 ${bodyClass}`}>{children}</Body>
    </section>
  );
}

export function Field({ id, label, description, children }: { id: string; label: string; description: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-[#302a26]">{label}</label>
      <p id={`${id}-desc`} className="text-[13px] leading-5 text-[#746b65]">{description}</p>
      <div className="pt-1">{children}</div>
    </div>
  );
}

export function Summary({ label, className = "", onEdit, children }: { label: string; className?: string; onEdit?: () => void; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0"><dt className="text-xs font-semibold text-[#6b625c]">{label}</dt><dd className={`text-[#241f1c] ${className}`}>{children}</dd></div>
      {onEdit && <button type="button" onClick={onEdit} className="shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold text-[#7d1f2a] hover:bg-[#f8efed] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">Edit</button>}
    </div>
  );
}

export function MiniField({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-semibold text-[#302a26]">{label}</span>
      {children}
    </label>
  );
}

export function CharacterCount({ value, max }: { value: string; max: number }) {
  const isNearLimit = max - value.length <= max * 0.1;
  return <p className={`mt-1 text-right text-[11px] font-medium tracking-tight ${isNearLimit ? "text-amber-600" : "text-[#8a817a]"}`}>{value.length}/{max}</p>;
}

/** Tells the person how their headline is doing while they type. */
export function HeadlineGuide({ length, count }: { length: number; count: number }) {
  const [text, tone] = length === 0 ? ["Aim for 50–75 characters.", "text-[#8a817a]"] : length < 50 ? ["A little more detail helps students choose you.", "text-[#8a817a]"] : length <= 75 ? ["Good length.", "text-emerald-700"] : ["Long headlines may be cut off in search results.", "text-amber-700"];
  return <p className="mt-1 flex justify-between gap-3 text-[11px] font-medium"><span className={tone} aria-live="polite">{text}</span><span className="tabular-nums text-[#8a817a]">{count}/120</span></p>;
}

export function StatusBadge({ label, value }: { label: string; value: string }) {
  const dot = value === "ACTIVE" || value === "VERIFIED" ? "bg-emerald-500" : value === "PENDING" || value === "UNVERIFIED" ? "bg-amber-500" : value === "REJECTED" || value === "SUSPENDED" ? "bg-red-500" : "bg-gray-400";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e2d9d0] bg-white px-2.5 py-0.5 text-xs font-semibold text-[#4e4742]">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      <span>{label}:</span>
      <span className="font-bold text-[#241f1c]">{formatStatus(value)}</span>
    </span>
  );
}

function formatStatus(value: string) {
  return value.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

/* Shared classes */

export const inputClass = "block w-full rounded-lg border border-[#d8cec5] bg-white px-3.5 py-2.5 text-sm text-[#302a26] outline-none transition placeholder:text-[#9a918a] focus:border-[#7d1f2a] focus:ring-2 focus:ring-[#7d1f2a]/15";
export const textareaClass = `${inputClass} resize-y`;

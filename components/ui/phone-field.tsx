"use client";

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { DEFAULT_PHONE_COUNTRY, parsePhone, phoneCountryOptions, type CountryCode } from "@/lib/phone";

type Props = {
  id: string;
  country: string;
  national: string;
  onChange: (value: { country: string; national: string }) => void;
  invalid?: boolean;
  describedBy?: string;
  disabled?: boolean;
  onBlur?: () => void;
};

/** Lower-case, accent-free text, so "cote" finds "Côte d’Ivoire". */
function fold(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/**
 * Country picker plus number input, the same everywhere a phone number is entered. The picker shows
 * "Zambia (+260)" and starts on Zambia. Pasting a full international number (+44 7911 123456) picks the
 * country for you. The field itself only keeps digits; the shared phone service does the real validation.
 * The picker opens a short searchable list (by country name, ISO code or calling code) instead of one long scroll.
 */
export default function PhoneField({ id, country, national, onChange, invalid = false, describedBy, disabled = false, onBlur }: Props) {
  const options = useMemo(() => phoneCountryOptions(), []);
  const selected = options.find((option) => option.code === country) ?? options[0];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = `${id}-countries`;

  // Matches the name, the two-letter code, or the calling code with or without "+". With no search, Zambia is listed first.
  const results = useMemo(() => {
    const text = fold(query.trim().replace(/^\+/, ""));
    if (!text) return [...options].sort((a, b) => Number(b.code === DEFAULT_PHONE_COUNTRY) - Number(a.code === DEFAULT_PHONE_COUNTRY));
    return options.filter((option) => fold(option.name).includes(text) || option.code.toLowerCase() === text || option.callingCode.startsWith(text));
  }, [options, query]);

  function close(returnFocus: boolean) {
    setOpen(false);
    setQuery("");
    if (returnFocus) triggerRef.current?.focus();
  }

  function choose(code: CountryCode) {
    onChange({ country: code, national });
    close(true);
  }

  // Close when the person clicks or taps anywhere else.
  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) { setOpen(false); setQuery(""); }
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("touchstart", away);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("touchstart", away);
    };
  }, [open]);

  // Keep the highlighted country in view while moving with the arrow keys.
  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function handleSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") { event.preventDefault(); setActive((current) => Math.min(current + 1, results.length - 1)); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setActive((current) => Math.max(current - 1, 0)); }
    else if (event.key === "Enter") { event.preventDefault(); if (results[active]) choose(results[active].code); }
    else if (event.key === "Escape") { event.preventDefault(); close(true); }
    else if (event.key === "Tab") close(false);
  }

  function handleInput(raw: string) {
    if (raw.includes("+")) {
      const pasted = parsePhone(raw);
      if (pasted.ok) return onChange({ country: pasted.country, national: pasted.national });
    }
    onChange({ country, national: raw.replace(/\D/g, "").slice(0, 15) });
  }

  return (
    <div ref={rootRef} className="relative">
    <div className={`flex items-stretch overflow-hidden rounded-xl border bg-white focus-within:ring-2 ${invalid ? "border-[#7d1f2a] focus-within:ring-[#7d1f2a]/10" : "border-[#ded3ca] focus-within:border-[#7d1f2a] focus-within:ring-[#7d1f2a]/10"}`}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Country calling code: ${selected.name} +${selected.callingCode}. Change country`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => { if (open) close(false); else { setActive(0); setOpen(true); } }}
        className="flex shrink-0 items-center gap-1 border-r border-[#ded3ca] bg-[#fcfaf7] px-3 text-sm font-medium text-[#3f3734] outline-none disabled:opacity-60"
      >
        {selected.code} +{selected.callingCode}
        <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 text-[#8a7f7a]" fill="currentColor"><path d="M5.5 7.5 10 12l4.5-4.5-1-1L10 10 6.5 6.5z" /></svg>
      </button>
      <input
        id={id}
        name="phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder={selected.code === DEFAULT_PHONE_COUNTRY ? "97 1234567" : "Phone number"}
        value={national}
        disabled={disabled}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => handleInput(event.target.value)}
        onBlur={onBlur}
        className="min-w-0 flex-1 bg-transparent px-4 py-3 text-sm outline-none placeholder:text-[#a79b95]"
      />
    </div>
      {open && (
        <div className="tx-pop absolute left-0 top-full z-30 mt-1.5 w-full max-w-sm rounded-xl border border-[#ded3ca] bg-white p-2 shadow-lg">
          <input
            autoFocus
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={results[active] ? `${id}-country-${results[active].code}` : undefined}
            aria-label="Search countries"
            placeholder="Search country or code"
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActive(0); }}
            onKeyDown={handleSearchKey}
            className="w-full rounded-lg border border-[#ded3ca] px-3 py-2 text-sm outline-none placeholder:text-[#a79b95] focus:border-[#7d1f2a]"
          />
          <ul ref={listRef} id={listId} role="listbox" aria-label="Countries" className="mt-1.5 max-h-56 overflow-y-auto overscroll-contain">
            {results.length === 0 ? (
              <li role="presentation" className="px-3 py-2 text-sm text-[#6d6260]">No country matches “{query.trim()}”.</li>
            ) : results.map((option, index) => (
              <li
                key={option.code}
                id={`${id}-country-${option.code}`}
                role="option"
                aria-selected={option.code === selected.code}
                onMouseEnter={() => setActive(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option.code)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm ${index === active ? "bg-[#f4eceb]" : ""} ${option.code === selected.code ? "font-semibold text-[#7d1f2a]" : "text-[#3f3734]"}`}
              >
                <span className="min-w-0 truncate">{option.name}</span>
                <span className="shrink-0 text-xs text-[#6d6260]">+{option.callingCode}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

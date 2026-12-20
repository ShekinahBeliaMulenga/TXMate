"use client";

import { useEffect, useState } from "react";
import Sheet from "./sheet";
import { Glyph } from "./session-ui";

export type PickOption<T extends string> = { value: T; label: string; hint?: string; disabled?: boolean };

/**
 * A choice made in a pop-up instead of the browser's own dropdown. The field shows the current choice; opening it
 * blurs the page behind and lists every option, so the list looks the same on every device and is easy to tap.
 * `className` styles the field (it should set height, border and text size, not display or padding on the right).
 */
export default function SelectSheet<T extends string>({ id, label, value, options, onChange, disabled, placeholder, className, describedBy }: {
  id?: string;
  /** Names the field for screen readers and titles the pop-up. */
  label: string;
  value: T | "";
  options: PickOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Shown while nothing is chosen. */
  placeholder?: string;
  className?: string;
  describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((option) => option.value === value);

  // Escape closes only this pop-up, even when it sits on top of another one.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  return (
    <>
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${current?.label ?? placeholder ?? "none chosen"}`}
        aria-describedby={describedBy}
        onClick={() => setOpen(true)}
        className={`flex items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60 ${className ?? ""}`}
      >
        <span className={`min-w-0 flex-1 truncate ${current ? "" : "text-[#8a7f7a]"}`}>{current?.label ?? placeholder ?? ""}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 flex-none text-[#8a7f7a]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open ? (
        <Sheet label={label} onClose={() => setOpen(false)}>
          <div className="px-4 pb-4 pt-4">
            <p className="pr-10 text-sm font-semibold text-[#282321]">{label}</p>
            <ul role="listbox" aria-label={label} className="mt-3 space-y-1">
              {options.map((option) => {
                const on = option.value === value;
                return (
                  <li key={option.value} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={on}
                      disabled={option.disabled}
                      onClick={() => { onChange(option.value); setOpen(false); }}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-left text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 ${on ? "bg-[#f4e5e2] font-semibold text-[#7d1f2a]" : "bg-white text-[#282321] hover:bg-[#f4efea]"} disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white`}
                    >
                      <span className="min-w-0">
                        <span className="block">{option.label}</span>
                        {option.hint ? <span className="mt-0.5 block text-xs font-normal text-[#6d6260]">{option.hint}</span> : null}
                      </span>
                      {on ? <Glyph name="check" className="h-4 w-4 flex-none" /> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}

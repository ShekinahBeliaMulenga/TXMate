"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import Sheet from "@/components/student/sheet";
import { CharacterCount, MiniField, inputClass, textareaClass } from "./form-ui";
import type { EntryConfig } from "./entry-config";

/**
 * A pop-up for adding or editing one entry. It works on its own copy, so Cancel discards changes
 * and the page only updates when the entry is saved.
 */
export default function EntryDialog<T extends { key: string }>({ config, initial, isNew, onSave, onClose }: { config: EntryConfig<T>; initial: T; isNew: boolean; onSave: (row: T) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<T>(initial);
  const [problem, setProblem] = useState("");
  const formId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const fields = config.fields(new Date().getUTCFullYear());
  const values = draft as unknown as Record<string, string>;

  // The pop-up moves focus to its close button when it opens; the first field is the better place to start.
  useEffect(() => { formRef.current?.querySelector<HTMLElement>("input, textarea")?.focus(); }, []);

  function change(name: string, value: string) {
    setDraft((current) => ({ ...current, [name]: value }));
    setProblem("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const issue = config.problem?.(draft) ?? null;
    if (issue) { setProblem(issue); return; }
    onSave(draft);
  }

  const footer = (
    <div className="flex justify-end gap-2">
      <button type="button" onClick={onClose} className="rounded-lg border border-[#d8cec5] bg-white px-4 py-2 text-sm font-semibold text-[#4e4742] transition hover:bg-[#faf8f6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">Cancel</button>
      <button type="submit" form={formId} className="rounded-lg bg-[#7d1f2a] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">{isNew ? `Add ${config.noun}` : "Save"}</button>
    </div>
  );

  return (
    <Sheet label={isNew ? `Add a ${config.noun}` : `Edit ${config.noun}`} onClose={onClose} footer={footer}>
      <form ref={formRef} id={formId} onSubmit={submit} className="px-5 pb-6 pt-5 sm:px-6">
        <h2 className="pr-10 text-lg font-semibold tracking-tight text-[#241f1c]">{isNew ? `Add a ${config.noun}` : `Edit ${config.noun}`}</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {fields.map((field) => (
            <MiniField key={field.name} label={field.label} className={field.wide ? "sm:col-span-2" : ""}>
              {field.type === "textarea" ? (
                <>
                  <textarea value={values[field.name] ?? ""} onChange={(e) => change(field.name, e.target.value)} maxLength={field.maxLength} rows={3} placeholder={field.placeholder} className={textareaClass} />
                  {field.maxLength !== undefined && <CharacterCount value={values[field.name] ?? ""} max={field.maxLength} />}
                </>
              ) : (
                <input
                  type={field.type} inputMode={field.type === "number" ? "numeric" : undefined} value={values[field.name] ?? ""} onChange={(e) => change(field.name, e.target.value)}
                  required={field.required} maxLength={field.maxLength} min={field.min} max={field.max} placeholder={field.placeholder} className={inputClass}
                />
              )}
            </MiniField>
          ))}
        </div>
        {problem && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{problem}</p>}
      </form>
    </Sheet>
  );
}

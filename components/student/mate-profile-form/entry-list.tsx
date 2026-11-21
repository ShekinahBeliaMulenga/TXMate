"use client";

import { useState } from "react";
import ConfirmSheet from "@/components/student/confirm-sheet";
import { Svg } from "./form-ui";
import { MAX_ROWS } from "./types";
import type { EntryConfig } from "./entry-config";

const PENCIL = "M16.862 4.487a2.121 2.121 0 013 3L8.25 19.099 4 20l.901-4.25L16.862 4.487z";
const TRASH = "M4 7h16M10 11v6m4-6v6M9 7V5.75A1.75 1.75 0 0110.75 4h2.5A1.75 1.75 0 0115 5.75V7m-9 0 .9 12.15A2 2 0 008.895 21h6.21a2 2 0 001.995-1.85L18 7";

/** The entries added so far, one line each. Adding and editing happen in the pop-up. */
export default function EntryList<T extends { key: string }>({ config, rows, empty, addLabel, onAdd, onEdit, onRemove }: { config: EntryConfig<T>; rows: T[]; empty: string; addLabel: string; onAdd: () => void; onEdit: (row: T) => void; onRemove: (key: string) => void }) {
  const [removing, setRemoving] = useState<T | null>(null);
  const add = (
    <button type="button" onClick={onAdd} disabled={rows.length >= MAX_ROWS} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#7d1f2a] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#681923] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40 disabled:cursor-not-allowed disabled:opacity-50">
      <span aria-hidden="true" className="text-sm leading-none">+</span>
      {rows.length >= MAX_ROWS ? "Limit reached" : addLabel}
    </button>
  );

  if (rows.length === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-xl bg-[#f8f4f0] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-[#6b625c]">{empty}</p>
        {add}
      </div>
    );
  }

  return (
    <>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.key} className="flex items-start gap-2 rounded-xl border border-[#e2d9d0] bg-white p-4 shadow-sm">
            <button type="button" onClick={() => onEdit(row)} aria-label={`Edit ${config.title(row)}`} className="min-w-0 flex-1 rounded text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/40">
              <span className="block truncate text-sm font-semibold text-[#241f1c]">{config.title(row)}</span>
              {config.subtitle(row) && <span className="mt-0.5 block truncate text-xs text-[#6b625c]">{config.subtitle(row)}</span>}
            </button>
            <div className="-mr-1.5 -mt-1 flex shrink-0 items-center">
              <button type="button" onClick={() => onEdit(row)} aria-label={`Edit ${config.title(row)}`} title="Edit" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6b625c] transition hover:bg-[#f6f1ec] hover:text-[#7d1f2a] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7d1f2a]/30">
                <Svg className="h-4 w-4" d={PENCIL} />
              </button>
              <button type="button" onClick={() => setRemoving(row)} aria-label={`Remove ${config.title(row)}`} title="Remove" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6b625c] transition hover:bg-red-50 hover:text-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300">
                <Svg className="h-4 w-4" d={TRASH} />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-3">{add}<span className="text-[11px] font-medium text-[#8a817a]">{rows.length}/{MAX_ROWS}</span></div>
      {removing && (
        <ConfirmSheet
          title={`Remove this ${config.noun}?`}
          message={`"${config.title(removing)}" will be taken off your profile when you save your changes.`}
          confirmLabel="Remove"
          onClose={() => setRemoving(null)}
          onConfirm={() => { onRemove(removing.key); setRemoving(null); }}
        />
      )}
    </>
  );
}

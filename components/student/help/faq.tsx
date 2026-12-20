"use client";

import { useState } from "react";
import { HELP_TOPICS } from "@/lib/help/topics";
import { StatusKey } from "./status-key";

/** Short answers to the questions people ask most, with a box to narrow them down. Plain disclosure boxes. */
export function Faq() {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = HELP_TOPICS.filter((item) => {
    const text = `${item.question} ${item.answer}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  return (
    <section aria-labelledby="faq-heading">
      <h2 id="faq-heading" className="text-lg font-semibold text-[#282321]">Quick answers</h2>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search the answers"
        aria-label="Search the answers"
        maxLength={80}
        className="mt-2 block h-11 w-full rounded-xl border border-[#e2d9d0] bg-white px-3.5 text-base text-[#282321] outline-none placeholder:text-[#9a8f88] focus:border-[#7d1f2a] focus:ring-2 focus:ring-[#7d1f2a]/10 sm:text-sm"
      />
      {shown.length === 0 && (
        <p role="status" className="mt-2 rounded-xl border border-[#e8e0d9] bg-white px-4 py-3 text-[13px] text-[#625954]">
          No answer matches that. Report a problem and the team will help.
        </p>
      )}
      {shown.length > 0 && (
      <div className="mt-2 divide-y divide-[#eee7e0] overflow-hidden rounded-xl border border-[#e8e0d9] bg-white">
        {shown.map((item) => (
          <details key={item.question} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2.5 text-sm font-medium text-[#282321] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#7d1f2a] [&::-webkit-details-marker]:hidden">
              {item.question}
              <span aria-hidden="true" className="text-[#7d1f2a] transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="px-4 pb-3 text-[13px] leading-5 text-[#625954]">{item.answer}</p>
            {item.showStatusKey ? <StatusKey className="px-4 pb-3.5" /> : null}
          </details>
        ))}
      </div>
      )}
    </section>
  );
}

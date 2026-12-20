"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { readJsonOrNull } from "@/lib/client/read-json";

type Notice = { reminder: boolean; graduationYear: number | null; pending: unknown | null; rejected: { reason: string | null } | null };

/**
 * A one-line pointer on the profile, shown only when there is something to act on: a request that was not approved,
 * or an expected graduation year that has passed. The request itself lives in Settings.
 */
export default function StatusRequestNotice() {
  const [state, setState] = useState<Notice | null>(null);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await fetch("/api/student/status-request", { cache: "no-store" });
        const data = await readJsonOrNull<Notice>(response);
        if (active && response.ok && data) setState(data);
      } catch { /* The notice is optional. */ }
    })();
    return () => { active = false; };
  }, []);

  if (!state || state.pending) return null;
  const text = state.rejected ? "Your last status request was not approved." : state.reminder ? `The year you expected to graduate (${state.graduationYear}) has passed.` : null;
  if (!text) return null;
  return (
    <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-xl bg-white px-4 py-3 text-[13px] text-[#3f3734] shadow-sm">
      <span>{text}</span>
      <Link href="/student/settings#status" className="font-semibold text-[#7d1f2a] hover:underline hover:underline-offset-2">Update my status</Link>
    </p>
  );
}

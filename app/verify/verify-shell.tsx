import type { ReactNode } from "react";

/** The plain frame shared by both verify pages: logo, a heading and a card. No sign-in, no navigation into the app. */
export function VerifyShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center bg-[#faf8f6] px-4 py-10 sm:py-16">
      <div className="w-full max-w-md">
        <p className="font-display text-3xl text-[#4a1024]">TX<span className="text-[#7d1f2a]">Mate</span></p>
        <h1 className="mt-6 font-heading font-semibold text-2xl leading-tight text-[#282321]">{title}</h1>
        <div className="mt-5">{children}</div>
      </div>
    </main>
  );
}

export const VERIFY_INPUT = "w-full rounded-xl border border-[#d9cfc7] bg-white px-4 py-3 text-base tracking-wide text-[#282321] placeholder:text-[#a99d95] outline-none transition focus:border-[#7d1f2a] focus:ring-4 focus:ring-[#7d1f2a]/10";

/** The code form. A plain GET, so it works without scripts and the result has an address that can be shared. */
export function VerifyForm({ initial = "", error }: { initial?: string; error?: string }) {
  return (
    <form action="/verify" method="get" className="space-y-3">
      <label htmlFor="verify-code" className="block text-sm font-medium text-[#282321]">Verification code</label>
      <input id="verify-code" name="code" defaultValue={initial} maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="TXM-XXXX-XXXX-XXXX" className={VERIFY_INPUT} aria-describedby={error ? "verify-error" : undefined} />
      {error ? <p id="verify-error" role="alert" className="text-sm text-[#a3262f]">{error}</p> : null}
      <button type="submit" className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-[#7d1f2a] px-4 text-sm font-semibold text-white transition hover:bg-[#681923] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7d1f2a]">Check code</button>
    </form>
  );
}

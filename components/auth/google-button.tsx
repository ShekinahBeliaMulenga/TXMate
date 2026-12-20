"use client";

import { authClient } from "@/lib/auth-client";

/** Starts Google sign-in or sign-up (Google creates the account on first use, then TXMate sends new people to onboarding). */
export async function startGoogleAuth(): Promise<string | null> {
  try {
    const result = await authClient.signIn.social({
      provider: "google",
      callbackURL: "/auth/google/callback",
      newUserCallbackURL: "/auth/google/callback",
      errorCallbackURL: "/auth/google/callback?status=error",
    });
    return result.error ? result.error.message || "Unable to continue with Google." : null;
  } catch {
    return "Unable to continue with Google. Please try again.";
  }
}

/** The "Continue with Google" button shared by the sign-in and sign-up pages. */
export default function GoogleButton({ loading, disabled, onClick }: { loading: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-800 transition hover:bg-gray-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#6b1728]/15 disabled:cursor-not-allowed disabled:opacity-60">
      <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" /><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" /><path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z" /><path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 5.8 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z" /></svg>
      {loading ? "Connecting to Google..." : "Continue with Google"}
    </button>
  );
}

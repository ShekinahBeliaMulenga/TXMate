"use client";

import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import ConfirmSheet from "@/components/student/confirm-sheet";
import { requestJson } from "./settings-api";
import { FOCUS, HINT, INPUT, InfoNote, LABEL } from "./settings-ui";

/**
 * Delete the account. The person types their email, then confirms in a second step. What happens is spelled out first:
 * personal details are removed for good, while sessions and ratings that other people rely on stay, without the name.
 */
export default function DeleteAccountSection({ email }: { email: string }) {
  const [typed, setTyped] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!matches) return;
    setError(null);
    setConfirming(true);
  }

  async function deleteAccount() {
    setBusy(true);
    setError(null);
    try {
      await requestJson<{ ok: true }>("/api/student/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmEmail: typed.trim() }) }, "Could not delete your account.");
      await authClient.signOut().catch(() => undefined);
      window.location.replace("/");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete your account.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="space-y-2 text-sm leading-6 text-[#4e4742]">
        <p>Deleting your account is permanent. TXMate removes your name, email, photo, phone number, bio, student ID, sign-in methods and the text of your messages and review comments.</p>
        <p>Sessions, ratings and requests that other people rely on stay, without your name. Downloaded attendance records stop verifying.</p>
        <p>You can&rsquo;t delete your account while you have a session that has not finished. Finish or cancel it first.</p>
      </div>

      <div>
        <label htmlFor="delete-confirm" className={LABEL}>Type your email to confirm</label>
        <input
          id="delete-confirm"
          type="email"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder={email}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          className={`mt-2 ${INPUT}`}
        />
        <p className={HINT}>Your account email is {email}.</p>
      </div>

      <InfoNote>This can&rsquo;t be undone. You will be signed out everywhere.</InfoNote>

      <button
        type="submit"
        disabled={!matches}
        className={`flex h-12 w-full items-center justify-center rounded-xl bg-[#b3261e] text-sm font-semibold text-white shadow-sm transition hover:bg-[#9c211a] disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS}`}
      >
        Delete my account
      </button>

      {confirming && (
        <ConfirmSheet
          title="Delete your account?"
          message="Your personal details will be removed for good and you will be signed out. This can't be undone."
          confirmLabel="Delete account"
          busyLabel="Deleting..."
          busy={busy}
          error={error}
          onConfirm={() => void deleteAccount()}
          onClose={() => { if (!busy) { setConfirming(false); setError(null); } }}
        />
      )}
    </form>
  );
}

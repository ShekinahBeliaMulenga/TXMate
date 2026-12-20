"use client";

import { useCallback, useState, type KeyboardEvent } from "react";

/**
 * The state of editing one message in a chat: which message, the draft, errors and saving. The caller supplies only
 * how to save (and throws an Error with a readable message on failure). The same hook can serve any chat screen.
 */
export function useMessageEdit<M extends { id: string; body: string }>(save: (message: M, text: string) => Promise<void>) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const start = useCallback((message: M) => { setEditingId(message.id); setDraft(message.body); setError(""); }, []);
  const cancel = useCallback(() => { setEditingId(null); setError(""); }, []);

  const submit = useCallback(async (message: M) => {
    const text = draft.trim();
    if (busy) return;
    if (!text) { setError("A message cannot be empty."); return; }
    if (text === message.body) { cancel(); return; }
    setBusy(true); setError("");
    try {
      await save(message, text);
      setEditingId(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to edit this message.");
    } finally {
      setBusy(false);
    }
  }, [busy, cancel, draft, save]);

  // Escape cancels. Enter saves with a keyboard; on a phone Enter stays a new line.
  const onKeyDown = useCallback((event: KeyboardEvent<HTMLTextAreaElement>, message: M) => {
    if (event.key === "Escape") { event.preventDefault(); cancel(); return; }
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) { event.preventDefault(); void submit(message); }
  }, [cancel, submit]);

  return { editingId, draft, setDraft, error, busy, start, cancel, submit, onKeyDown };
}

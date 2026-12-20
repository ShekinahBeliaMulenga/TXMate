/**
 * When Sheks may pop up a "Need help?" bubble. The aim is to be seen a few times at most, then leave people alone:
 * never after they have opened Sheks or chosen "Don't ask again", at most once per visit, and only a few times ever.
 * The storage is passed in so the rules can be tested without a browser.
 */

export type NudgeState = { muted: boolean; opened: boolean; shown: number };
export type KeyValueStorage = Pick<Storage, "getItem" | "setItem">;

/** The most times the bubble is ever shown to one person on one device. */
export const MAX_LIFETIME_NUDGES = 3;

const KEY = "txmate-sheks";
const VISIT_KEY = "txmate-sheks-visit";
const EMPTY: NudgeState = { muted: false, opened: false, shown: 0 };

export function readNudgeState(storage: KeyValueStorage | null): NudgeState {
  if (!storage) return EMPTY;
  try {
    const parsed = JSON.parse(storage.getItem(KEY) ?? "null") as Partial<NudgeState> | null;
    return {
      muted: parsed?.muted === true,
      opened: parsed?.opened === true,
      shown: Number.isFinite(parsed?.shown) ? Math.max(0, Number(parsed?.shown)) : 0,
    };
  } catch {
    return EMPTY;
  }
}

function write(storage: KeyValueStorage | null, state: NudgeState) {
  if (!storage) return;
  try { storage.setItem(KEY, JSON.stringify(state)); } catch { /* the choice then lasts only until the page closes */ }
}

/** True when the bubble may be shown now. `visit` is the session storage, which remembers whether it was shown on this visit. */
export function canNudge(local: KeyValueStorage | null, visit: KeyValueStorage | null): boolean {
  const state = readNudgeState(local);
  if (state.muted || state.opened || state.shown >= MAX_LIFETIME_NUDGES) return false;
  try { if (visit?.getItem(VISIT_KEY) === "1") return false; } catch { /* treat unreadable storage as a fresh visit */ }
  return true;
}

export function recordNudgeShown(local: KeyValueStorage | null, visit: KeyValueStorage | null) {
  const state = readNudgeState(local);
  write(local, { ...state, shown: state.shown + 1 });
  try { visit?.setItem(VISIT_KEY, "1"); } catch { /* at worst it can show again on this visit */ }
}

export function muteNudges(local: KeyValueStorage | null) {
  write(local, { ...readNudgeState(local), muted: true });
}

/** Someone who has opened Sheks knows it is there, so the bubble stops. */
export function markSheksOpened(local: KeyValueStorage | null) {
  write(local, { ...readNudgeState(local), opened: true });
}

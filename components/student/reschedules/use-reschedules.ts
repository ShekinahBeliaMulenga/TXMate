import { readJson } from "@/lib/client/read-json";
import { useCallback, useEffect, useReducer, useRef } from "react";
import type { RescheduleBox, RescheduleItem, RescheduleResponse } from "./types";

const ENDPOINT = "/api/student/reschedules";
const DEFAULT_ERROR = "Unable to load rescheduling proposals.";

type Phase = "initial" | "refreshing" | "more" | "idle";
type Mode = "replace" | "append";
type Loaded = { items: RescheduleItem[]; incomingCount: number; sentCount: number; page: number; hasMore: boolean };

type State = {
  box: RescheduleBox;
  items: RescheduleItem[];
  incomingCount: number;
  sentCount: number;
  page: number;
  hasMore: boolean;
  phase: Phase;
  error: string | null;
};

type Action =
  | { type: "switch"; box: RescheduleBox }
  | { type: "request"; phase: "refreshing" | "more" }
  | { type: "loaded"; mode: Mode; result: Loaded }
  | { type: "failed"; message: string };

const INITIAL_STATE: State = { box: "incoming", items: [], incomingCount: 0, sentCount: 0, page: 1, hasMore: false, phase: "initial", error: null };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "switch":
      return state.box === action.box ? state : { ...state, box: action.box, items: [], page: 1, hasMore: false, phase: "initial", error: null };
    case "request":
      return { ...state, phase: action.phase, error: null };
    case "loaded": {
      const seen = new Set(state.items.map((item) => item.id));
      const items = action.mode === "append" ? [...state.items, ...action.result.items.filter((item) => !seen.has(item.id))] : action.result.items;
      return { ...state, items, incomingCount: action.result.incomingCount, sentCount: action.result.sentCount, page: action.result.page, hasMore: action.result.hasMore, phase: "idle", error: null };
    }
    case "failed":
      return { ...state, phase: "idle", error: action.message };
  }
}

/** An error whose message came from the server and is safe to show. */
class ApiError extends Error {}

async function fetchPage(box: RescheduleBox, page: number, signal: AbortSignal): Promise<Loaded> {
  const response = await fetch(`${ENDPOINT}?box=${box}&page=${page}`, { cache: "no-store", headers: { Accept: "application/json" }, signal });
  let body: RescheduleResponse;
  try {
    body = (await readJson(response)) as RescheduleResponse;
  } catch {
    throw new ApiError(DEFAULT_ERROR);
  }
  if (!response.ok) throw new ApiError(body.error || DEFAULT_ERROR);
  const items = Array.isArray(body.proposals) ? body.proposals : [];
  return {
    items,
    incomingCount: typeof body.incomingCount === "number" ? body.incomingCount : 0,
    sentCount: typeof body.sentCount === "number" ? body.sentCount : 0,
    page: typeof body.page === "number" ? body.page : page,
    hasMore: Boolean(body.hasMore),
  };
}

export function useReschedules() {
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE);
  const { box, page } = state;
  // Only the most recent request may update state.
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async (targetBox: RescheduleBox, targetPage: number, mode: Mode) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const result = await fetchPage(targetBox, targetPage, controller.signal);
      if (controller.signal.aborted) return;
      dispatch({ type: "loaded", mode, result });
    } catch (cause) {
      if (controller.signal.aborted || (cause instanceof DOMException && cause.name === "AbortError")) return;
      dispatch({ type: "failed", message: cause instanceof ApiError ? cause.message : DEFAULT_ERROR });
    }
  }, []);

  useEffect(() => {
    void load(box, 1, "replace");
    return () => controllerRef.current?.abort();
  }, [load, box]);

  const setBox = useCallback((next: RescheduleBox) => dispatch({ type: "switch", box: next }), []);
  const refresh = useCallback(() => { dispatch({ type: "request", phase: "refreshing" }); void load(box, 1, "replace"); }, [load, box]);
  const loadMore = useCallback(() => { dispatch({ type: "request", phase: "more" }); void load(box, page + 1, "append"); }, [load, box, page]);

  return { ...state, setBox, refresh, loadMore };
}

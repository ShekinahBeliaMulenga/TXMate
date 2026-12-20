/**
 * Which of an Academic Mate's courses a student can still ask for help on. Pure, so the rule is easy to test.
 * The server stays the authority (it refuses a second open request for the same course); this only keeps the
 * screen from offering choices that would be refused.
 */
export function requestableOfferings<T extends { id: string }>(
  offerings: readonly T[],
  requestsByOffering: Readonly<Record<string, unknown>>,
): T[] {
  return offerings.filter((offering) => !requestsByOffering[offering.id]);
}

/** What the profile's main button should do, given how many courses can still be requested. */
export type RequestAction = "none" | "book-only-course" | "choose-course" | "all-requested";

export function requestAction(totalOfferings: number, requestableCount: number): RequestAction {
  if (totalOfferings === 0) return "none";
  if (requestableCount === 0) return "all-requested";
  return requestableCount === 1 ? "book-only-course" : "choose-course";
}

/** The word shown for an open request: its real status, kept short. */
export function requestStatusLabel(status: string): string {
  return status === "ACCEPTED" ? "Accepted" : "Pending";
}

type OpenRequest = { status: string; hasSession: boolean };

/**
 * Where the student should go from a request: a booked session lives on the Sessions page,
 * anything still waiting (or accepted without a session yet) is followed under My Requests.
 */
export function requestDestination(request: OpenRequest): { href: string; label: string } {
  if (request.status === "ACCEPTED" && request.hasSession) return { href: "/student/sessions", label: "Booked" };
  return { href: "/student/requests", label: requestStatusLabel(request.status) };
}

/**
 * What to say when every course already has an open request. All booked: send them to Sessions.
 * Otherwise their requests are still being followed under My Requests.
 */
export function allRequestedState(requests: readonly OpenRequest[]): { href: string; text: string } {
  const everyBooked = requests.length > 0 && requests.every((request) => request.status === "ACCEPTED" && request.hasSession);
  if (everyBooked) return { href: "/student/sessions", text: "Already booked" };
  return { href: "/student/requests", text: requests.length > 1 ? "Requests sent" : "Request sent" };
}

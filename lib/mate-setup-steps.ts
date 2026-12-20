/**
 * What an Academic Mate still has to do after creating a profile. Worked out from what is saved (courses, weekly
 * times, verification), never from a flag, so the list is the same on every device and shrinks as the work is done.
 */
export type SetupStepId = "offerings" | "availability" | "verification";
/** todo: nothing done yet. attention: tried and needs fixing. waiting: done on their side, an admin has to act. done: finished. */
export type SetupStepState = "todo" | "attention" | "waiting" | "done";
export type MateVerificationState = "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";

export type SetupFacts = {
  /** Courses the mate offers that students can currently request. */
  activeOfferings: number;
  /** Weekly time slots that are switched on, on those courses. */
  activeSlots: number;
  verification: MateVerificationState;
};

export type SetupStep = { id: SetupStepId; title: string; text: string; href: string; state: SetupStepState };

const OFFERINGS_HREF = "/student/academic-mate/offerings";
const AVAILABILITY_HREF = "/student/academic-mate/availability";
const VERIFICATION_HREF = "/student/academic-mate/verification";

export function buildSetupSteps(facts: SetupFacts): SetupStep[] {
  const hasOfferings = facts.activeOfferings > 0;
  const hasSlots = facts.activeSlots > 0;

  const verification: SetupStep = (() => {
    switch (facts.verification) {
      case "VERIFIED": return { id: "verification", title: "Get verified", text: "Your profile is verified.", href: VERIFICATION_HREF, state: "done" };
      case "PENDING": return { id: "verification", title: "Verification under review", text: "An administrator is checking your documents. You will be notified.", href: VERIFICATION_HREF, state: "waiting" };
      case "REJECTED": return { id: "verification", title: "Fix your verification", text: "Your last request was not approved. Read the feedback and send it again.", href: VERIFICATION_HREF, state: "attention" };
      default: return { id: "verification", title: "Get verified", text: "Upload your documents. Only verified mates appear to students.", href: VERIFICATION_HREF, state: "todo" };
    }
  })();

  return [
    hasOfferings
      ? { id: "offerings", title: "Add the courses you teach", text: "You have a course students can request.", href: OFFERINGS_HREF, state: "done" }
      : { id: "offerings", title: "Add the courses you teach", text: "Set your rate and session length. Students find you through your courses.", href: OFFERINGS_HREF, state: "todo" },
    hasSlots
      ? { id: "availability", title: "Set your availability", text: "Students can book the times you set.", href: AVAILABILITY_HREF, state: "done" }
      : { id: "availability", title: "Set your availability", text: hasOfferings ? "Choose when students can book you." : "Add a course first, then choose when students can book you.", href: hasOfferings ? AVAILABILITY_HREF : OFFERINGS_HREF, state: "todo" },
    verification,
  ];
}

/** Steps the person can act on now. Waiting does not count: nothing is left for them to do. */
export function actionableSteps(steps: readonly SetupStep[]): SetupStep[] {
  return steps.filter((step) => step.state === "todo" || step.state === "attention");
}

export function isSetupFacts(value: unknown): value is SetupFacts {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return Number.isInteger(v.activeOfferings) && Number.isInteger(v.activeSlots)
    && (v.verification === "UNVERIFIED" || v.verification === "PENDING" || v.verification === "VERIFIED" || v.verification === "REJECTED");
}

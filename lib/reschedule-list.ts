import type { Prisma } from "@/generated/prisma/client";

export const RESCHEDULE_PAGE_SIZE = 25;
export type RescheduleBox = "incoming" | "sent";

/**
 * Proposals worth showing: still waiting, for a time and an original session that are both in the
 * future, on an arrangement that can still be rescheduled (including a cancelled one-time session
 * that a new time would bring back). `incoming` are the ones the user must answer, `sent` the ones
 * they are waiting on. It works for students and Academic Mates alike, since the user id decides.
 */
export function rescheduleWhere(userId: string, box: RescheduleBox, now: Date): Prisma.SessionRescheduleRequestWhereInput {
  return {
    ...(box === "incoming" ? { respondingUserId: userId } : { proposedByUserId: userId }),
    status: "PENDING",
    proposedStart: { gt: now },
    session: {
      is: {
        scheduledStart: { gt: now },
        status: { in: ["SCHEDULED", "CANCELLED"] },
        request: {
          is: {
            OR: [
              { arrangementStatus: "ACTIVE" },
              { arrangementType: "ONE_TIME", arrangementStatus: "CANCELLED", status: "CANCELLED" },
            ],
          },
        },
      },
    },
  };
}

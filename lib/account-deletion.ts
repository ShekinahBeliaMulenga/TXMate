import { prisma } from "@/lib/prisma";
import { erasePersonalData } from "@/lib/admin/anonymise";

export type DeleteOwnAccountResult = { ok: true } | { ok: false; status: 400 | 403 | 404 | 409; error: string };

/**
 * Lets a person delete their own account. It removes their personal details the same way an admin's "anonymise"
 * does (sessions, ratings and requests other people rely on stay, without the person's name). It is irreversible.
 * The person must type their email to confirm, admins can't use it, and it is refused while they have sessions
 * that have not finished. Every sign-in session is removed, so they are signed out everywhere.
 */
export async function deleteOwnAccount(input: { userId: string; confirmEmail: string }): Promise<DeleteOwnAccountResult> {
  return prisma.$transaction(
    async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: input.userId },
        select: {
          id: true,
          email: true,
          anonymisedAt: true,
          adminProfile: { select: { id: true } },
          studentProfile: { select: { id: true } },
          academicMate: { select: { id: true } },
        },
      });
      if (!user || user.anonymisedAt) return { ok: false as const, status: 404 as const, error: "Account not found." };
      if (user.adminProfile) return { ok: false as const, status: 403 as const, error: "Admin accounts can’t be deleted here. Ask another admin." };
      if (input.confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
        return { ok: false as const, status: 400 as const, error: "The email you typed does not match your account." };
      }
      const blocked = await erasePersonalData(tx, user, "self");
      if (blocked) return blocked;
      return { ok: true as const };
    },
    { timeout: 30_000 },
  );
}

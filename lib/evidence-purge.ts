import { prisma } from "@/lib/prisma";
import { deleteR2Object } from "@/lib/r2";

const BATCH = 200;

export type EvidencePurgeResult = { due: number; removed: number; failed: number };

/**
 * Deletes identity and status-change documents whose keep-until date has passed (14 days after an approval or a
 * rejection), from private storage and from the database. A file is removed from storage before its row, so a failure
 * never leaves a stored document that nothing points to. With `dryRun` it only counts what is due.
 */
export async function purgeDueEvidence(now = new Date(), options: { dryRun?: boolean } = {}): Promise<EvidencePurgeResult> {
  const result: EvidencePurgeResult = { due: 0, removed: 0, failed: 0 };
  const where = { purgeAfter: { not: null, lte: now } } as const;

  const mateDocs = await prisma.academicMateEvidence.findMany({ where, select: { id: true, storageKey: true }, take: BATCH });
  const statusDocs = await prisma.studentStatusEvidence.findMany({ where, select: { id: true, storageKey: true }, take: BATCH });
  result.due = mateDocs.length + statusDocs.length;
  if (options.dryRun) return result;

  for (const item of mateDocs) {
    try {
      await deleteR2Object(item.storageKey);
      await prisma.academicMateEvidence.deleteMany({ where: { id: item.id } });
      result.removed++;
    } catch (error) {
      result.failed++;
      console.error(`Could not delete document ${item.id}:`, error instanceof Error ? error.message : error);
    }
  }
  for (const item of statusDocs) {
    try {
      await deleteR2Object(item.storageKey);
      await prisma.studentStatusEvidence.deleteMany({ where: { id: item.id } });
      result.removed++;
    } catch (error) {
      result.failed++;
      console.error(`Could not delete status document ${item.id}:`, error instanceof Error ? error.message : error);
    }
  }
  return result;
}

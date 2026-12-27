import "dotenv/config";
import { prisma } from "../lib/prisma";
import { purgeDueEvidence } from "../lib/evidence-purge";

/**
 * Deletes identity documents whose keep-until date has passed (14 days after an approval or a rejection).
 * The app already does this on its own schedule (see lib/scheduled-jobs.ts); this script is for running it by hand:
 *
 *   npx tsx scripts/purge-verification-evidence.ts
 *
 * Add --dry-run to count what would be deleted without deleting anything.
 */
async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const result = await purgeDueEvidence(new Date(), { dryRun });
  console.log(dryRun ? `${result.due} document(s) are due for deletion.` : `Deleted ${result.removed} document(s). ${result.failed} failed.`);
  await prisma.$disconnect();
  if (result.failed > 0) process.exit(1);
}

void main();

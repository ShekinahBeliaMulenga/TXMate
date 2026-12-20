-- Students can send a problem report from the Help page; admins answer it from the existing Support cases.
ALTER TABLE "SupportCase" ADD COLUMN "reporterUserId" TEXT;
ALTER TABLE "SupportCaseNote" ADD COLUMN "visibleToReporter" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SupportCaseNote" ADD COLUMN "fromReporter" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "SupportCase_reporterUserId_createdAt_idx" ON "SupportCase"("reporterUserId", "createdAt");

ALTER TABLE "SupportCase" ADD CONSTRAINT "SupportCase_reporterUserId_fkey" FOREIGN KEY ("reporterUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

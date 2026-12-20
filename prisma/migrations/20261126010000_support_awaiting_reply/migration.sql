-- Marks student reports whose latest message has not been answered yet, so admins can see and filter them.
ALTER TABLE "SupportCase" ADD COLUMN "awaitingAdminReply" BOOLEAN NOT NULL DEFAULT false;

-- Reports already sent in by students and still open have not had a reply sent back.
UPDATE "SupportCase" SET "awaitingAdminReply" = true WHERE "reporterUserId" IS NOT NULL AND "status" IN ('OPEN', 'IN_PROGRESS');

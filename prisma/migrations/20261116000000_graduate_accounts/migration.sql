-- Graduate accounts: people who have finished and are waiting to graduate, or already have their degree.
ALTER TYPE "StudentStatus" ADD VALUE IF NOT EXISTS 'COMPLETED';
ALTER TYPE "EvidenceKind" ADD VALUE IF NOT EXISTS 'DEGREE_CERTIFICATE';
ALTER TYPE "EvidenceKind" ADD VALUE IF NOT EXISTS 'COMPLETION_LETTER';
ALTER TABLE "StudentProfile" ADD COLUMN IF NOT EXISTS "graduationYear" INTEGER;

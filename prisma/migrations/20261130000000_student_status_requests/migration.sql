-- Requests to be shown as awaiting graduation or as a graduate, with the proof an admin reads before deciding.
CREATE TYPE "StatusRequestState" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN');

CREATE TABLE "StudentStatusRequest" (
    "id" TEXT NOT NULL,
    "studentProfileId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fromStatus" "StudentStatus" NOT NULL,
    "toStatus" "StudentStatus" NOT NULL,
    "graduationYear" INTEGER NOT NULL,
    "note" TEXT,
    "state" "StatusRequestState" NOT NULL DEFAULT 'PENDING',
    "openKey" TEXT,
    "decisionReason" TEXT,
    "reviewedByAdminId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudentStatusRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StudentStatusEvidence" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "kind" "EvidenceKind" NOT NULL,
    "storageKey" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "purgeAfter" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentStatusEvidence_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StudentStatusRequest_openKey_key" ON "StudentStatusRequest"("openKey");
CREATE INDEX "StudentStatusRequest_state_createdAt_idx" ON "StudentStatusRequest"("state", "createdAt");
CREATE INDEX "StudentStatusRequest_studentProfileId_createdAt_idx" ON "StudentStatusRequest"("studentProfileId", "createdAt");

CREATE UNIQUE INDEX "StudentStatusEvidence_storageKey_key" ON "StudentStatusEvidence"("storageKey");
CREATE UNIQUE INDEX "StudentStatusEvidence_requestId_sha256_key" ON "StudentStatusEvidence"("requestId", "sha256");
CREATE INDEX "StudentStatusEvidence_requestId_idx" ON "StudentStatusEvidence"("requestId");
CREATE INDEX "StudentStatusEvidence_purgeAfter_idx" ON "StudentStatusEvidence"("purgeAfter");

ALTER TABLE "StudentStatusRequest" ADD CONSTRAINT "StudentStatusRequest_studentProfileId_fkey" FOREIGN KEY ("studentProfileId") REFERENCES "StudentProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentStatusRequest" ADD CONSTRAINT "StudentStatusRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StudentStatusRequest" ADD CONSTRAINT "StudentStatusRequest_reviewedByAdminId_fkey" FOREIGN KEY ("reviewedByAdminId") REFERENCES "AdminProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StudentStatusEvidence" ADD CONSTRAINT "StudentStatusEvidence_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "StudentStatusRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

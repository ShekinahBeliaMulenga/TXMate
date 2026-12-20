-- A verification code for every downloaded attendance report, so a PDF or CSV can be checked against what TXMate issued.
CREATE TYPE "AttendanceCertificateRole" AS ENUM ('STUDENT', 'ACADEMIC_MATE');

CREATE TABLE "AttendanceCertificate" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "AttendanceCertificateRole" NOT NULL,
    "holderName" TEXT NOT NULL,
    "periodLabel" TEXT NOT NULL,
    "periodFrom" TIMESTAMP(3),
    "periodTo" TIMESTAMP(3),
    "format" TEXT NOT NULL,
    "figures" JSONB NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "AttendanceCertificate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AttendanceCertificate_code_key" ON "AttendanceCertificate"("code");
CREATE INDEX "AttendanceCertificate_userId_issuedAt_idx" ON "AttendanceCertificate"("userId", "issuedAt");

ALTER TABLE "AttendanceCertificate" ADD CONSTRAINT "AttendanceCertificate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

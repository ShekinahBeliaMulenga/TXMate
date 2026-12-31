-- Group sessions with a seat limit. Existing offerings and requests become one-on-one, so nothing grows without limit.

-- CreateEnum
CREATE TYPE "MateOfferingFormat" AS ENUM ('ONE_ON_ONE', 'GROUP', 'BOTH');
CREATE TYPE "MateRequestFormat" AS ENUM ('ONE_ON_ONE', 'GROUP');

-- AlterTable
ALTER TABLE "MateOffering" ADD COLUMN "sessionFormat" "MateOfferingFormat" NOT NULL DEFAULT 'ONE_ON_ONE',
ADD COLUMN "groupCapacity" INTEGER;

ALTER TABLE "MateOffering" ADD CONSTRAINT "MateOffering_group_capacity_valid" CHECK (
  ("sessionFormat" = 'ONE_ON_ONE' AND "groupCapacity" IS NULL) OR
  ("sessionFormat" IN ('GROUP', 'BOTH') AND "groupCapacity" BETWEEN 2 AND 50)
);

ALTER TABLE "MateRequest" ADD COLUMN "sessionFormat" "MateRequestFormat" NOT NULL DEFAULT 'ONE_ON_ONE';

/*
  Warnings:

  - A unique constraint covering the columns `[enrollmentNo]` on the table `StudentProfile` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "RecruitmentDrive" ADD COLUMN     "ctcLpa" DOUBLE PRECISION,
ADD COLUMN     "lastDate" TIMESTAMP(3),
ADD COLUMN     "location" TEXT,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'open';

-- AlterTable
ALTER TABLE "StudentProfile" ADD COLUMN     "academicVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "branch" TEXT,
ADD COLUMN     "enrollmentNo" TEXT,
ADD COLUMN     "year" INTEGER,
ALTER COLUMN "cgpa" DROP NOT NULL,
ALTER COLUMN "activeBacklogs" DROP NOT NULL;

-- CreateTable
CREATE TABLE "SkillProof" (
    "id" SERIAL NOT NULL,
    "studentId" INTEGER NOT NULL,
    "skillId" INTEGER NOT NULL,
    "level" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "issuer" TEXT,
    "link" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "reviewerNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SkillProof_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudentProfile_enrollmentNo_key" ON "StudentProfile"("enrollmentNo");

-- AddForeignKey
ALTER TABLE "SkillProof" ADD CONSTRAINT "SkillProof_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "StudentProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillProof" ADD CONSTRAINT "SkillProof_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

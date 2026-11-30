import { prisma } from "@/lib/prisma";
import { analyzeSkillGap } from "@/lib/skillGap";

export async function getSkillGapRows(studentId: number, driveId: number) {
  const drive = await prisma.recruitmentDrive.findUnique({
    where: { id: driveId },
    include: { company: true, requirements: { include: { skill: true } } },
  });
  if (!drive) {
    return null;
  }

  const [assessments, claims, proofs] = await Promise.all([
    prisma.assessmentResult.findMany({
      where: { studentId },
      orderBy: { takenAt: "desc" },
    }),
    prisma.studentSkill.findMany({ where: { studentId } }),
    prisma.skillProof.findMany({
      where: { studentId, status: { in: ["pending", "verified"] } },
    }),
  ]);

  const latestScores: Record<number, number> = {};
  for (const a of assessments) {
    if (latestScores[a.skillId] === undefined) {
      latestScores[a.skillId] = a.score;
    }
  }

  const claimedLevels: Record<number, number> = {};
  for (const c of claims) {
    claimedLevels[c.skillId] = c.selfReportedLevel;
  }

  const verifiedLevels: Record<number, number> = {};
  const pendingSkillIds: number[] = [];
  for (const p of proofs) {
    if (p.status === "verified") {
      verifiedLevels[p.skillId] = Math.max(verifiedLevels[p.skillId] ?? 0, p.level);
    } else if (!pendingSkillIds.includes(p.skillId)) {
      pendingSkillIds.push(p.skillId);
    }
  }

  const rows = analyzeSkillGap(
    drive.requirements.map((r) => ({
      skillId: r.skillId,
      skillName: r.skill.name,
      requiredLevel: r.requiredLevel,
    })),
    latestScores,
    claimedLevels,
    { verifiedLevels, pendingSkillIds }
  );

  return { drive, rows };
}
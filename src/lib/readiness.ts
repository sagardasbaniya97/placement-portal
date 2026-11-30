import type { SkillGapRow } from "@/lib/skillGap";

// ---- CHANGE THE FORMULA HERE ----
export const READINESS_CONFIG = {
  // Need assessment evidence for at least this share of required skills
  minEvidenceCoverage: 0.5,
  // Extra weight for important skills. Example: { DSA: 2 }. Default weight is 1.
  skillWeights: {} as Record<string, number>,
  // Score cut-offs for the label
  strongFrom: 75,
  developingFrom: 50,
};

export type ReadinessBand =
  | "strong"
  | "developing"
  | "needs_work"
  | "insufficient";

export type ReadinessResult = {
  score: number | null;
  band: ReadinessBand;
  provenCount: number;
  totalCount: number;
  message: string;
};

export function computeReadiness(rows: SkillGapRow[]): ReadinessResult {
  const totalCount = rows.length;
  const proven = rows.filter((r) => r.provenLevel !== null);
  const provenCount = proven.length;

  if (totalCount === 0) {
    return {
      score: null,
      band: "insufficient",
      provenCount,
      totalCount,
      message: "This drive has no skill requirements yet.",
    };
  }

  const coverage = provenCount / totalCount;
  if (coverage < READINESS_CONFIG.minEvidenceCoverage) {
    return {
      score: null,
      band: "insufficient",
      provenCount,
      totalCount,
      message: `Not enough evidence for a reliable score. Assessments exist for ${provenCount} of ${totalCount} required skills.`,
    };
  }

  let weightedPoints = 0;
  let totalWeight = 0;
  for (const r of proven) {
    const weight = READINESS_CONFIG.skillWeights[r.skillName] ?? 1;
    const points = Math.min((r.provenLevel as number) / r.requiredLevel, 1) * 100;
    weightedPoints += points * weight;
    totalWeight += weight;
  }
  const score = Math.round(weightedPoints / totalWeight);

  let band: ReadinessBand = "needs_work";
  if (score >= READINESS_CONFIG.strongFrom) band = "strong";
  else if (score >= READINESS_CONFIG.developingFrom) band = "developing";

  return {
    score,
    band,
    provenCount,
    totalCount,
    message: `Based on assessments for ${provenCount} of ${totalCount} required skills. This is an estimate, not a guarantee of placement.`,
  };
}
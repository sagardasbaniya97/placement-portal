import { scoreToLevel } from "@/lib/levels";

export type GapStatus =
  | "met"
  | "gap"
  | "pending_review"
  | "unverified"
  | "no_evidence";

export type EvidenceSource = "assessment" | "proof" | null;

export type SkillGapRow = {
  skillId: number;
  skillName: string;
  requiredLevel: number;
  latestScore: number | null;
  provenLevel: number | null;
  evidence: EvidenceSource;
  claimedLevel: number | null;
  status: GapStatus;
};

export type ProofInput = {
  verifiedLevels: Record<number, number>;
  pendingSkillIds: number[];
};

// Evidence order: assessment score > verified proof > pending proof > claim > nothing.
export function analyzeSkillGap(
  requirements: { skillId: number; skillName: string; requiredLevel: number }[],
  latestScores: Record<number, number>,
  claimedLevels: Record<number, number>,
  proofs: ProofInput
): SkillGapRow[] {
  return requirements.map((req) => {
    const score = latestScores[req.skillId];
    const verified = proofs.verifiedLevels[req.skillId];
    const claimed = claimedLevels[req.skillId];

    let provenLevel: number | null = null;
    let evidence: EvidenceSource = null;
    if (score !== undefined) {
      provenLevel = scoreToLevel(score);
      evidence = "assessment";
    } else if (verified !== undefined) {
      provenLevel = verified;
      evidence = "proof";
    }

    let status: GapStatus;
    if (provenLevel !== null) {
      status = provenLevel >= req.requiredLevel ? "met" : "gap";
    } else if (proofs.pendingSkillIds.includes(req.skillId)) {
      status = "pending_review";
    } else if (claimed !== undefined) {
      status = "unverified";
    } else {
      status = "no_evidence";
    }

    return {
      skillId: req.skillId,
      skillName: req.skillName,
      requiredLevel: req.requiredLevel,
      latestScore: score !== undefined ? score : null,
      provenLevel,
      evidence,
      claimedLevel: claimed !== undefined ? claimed : null,
      status,
    };
  });
}
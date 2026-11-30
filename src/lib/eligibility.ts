export type EligibilityStatus = "eligible" | "not_eligible" | "unverified";

export type EligibilityResult = {
  status: EligibilityStatus;
  eligible: boolean;
  reasons: string[];
};

export function checkEligibility(
  student: {
    cgpa: number | null;
    activeBacklogs: number | null;
    academicVerified: boolean;
  },
  drive: { minCgpa: number; maxActiveBacklogs: number }
): EligibilityResult {
  // Missing or unverified data is NOT treated as a failure or as zero.
  if (
    !student.academicVerified ||
    student.cgpa === null ||
    student.activeBacklogs === null
  ) {
    return {
      status: "unverified",
      eligible: false,
      reasons: [
        "Your CGPA and backlog details have not been verified by the placement cell yet",
      ],
    };
  }

  const reasons: string[] = [];

  if (student.cgpa < drive.minCgpa) {
    reasons.push(
      `CGPA is ${student.cgpa}, but minimum required is ${drive.minCgpa}`
    );
  }
  if (student.activeBacklogs > drive.maxActiveBacklogs) {
    reasons.push(
      `Active backlogs are ${student.activeBacklogs}, but maximum allowed is ${drive.maxActiveBacklogs}`
    );
  }

  const eligible = reasons.length === 0;
  return {
    status: eligible ? "eligible" : "not_eligible",
    eligible,
    reasons,
  };
}
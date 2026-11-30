import { parseFiniteNumber, text } from "@/lib/api";

// Shared validation for creating/editing a recruitment drive.
// Recruiters pass their own company name so they cannot post for another company.
export function validateDriveFields(
  body: Record<string, unknown>,
  companyNameOverride?: string
) {
  const companyName = companyNameOverride ?? text(body.companyName);
  const jobRole = text(body.jobRole);
  const details = text(body.details);
  const location = text(body.location);
  const minCgpa = parseFiniteNumber(body.minCgpa);
  const maxActiveBacklogs = parseFiniteNumber(body.maxActiveBacklogs);

  if (companyName === "" || companyName.length > 100) {
    return { error: "Company name is required (max 100 characters)" } as const;
  }
  if (jobRole === "" || jobRole.length > 100) {
    return { error: "Job role is required (max 100 characters)" } as const;
  }
  if (details.length > 1000) return { error: "Details are too long" } as const;
  if (location.length > 100) return { error: "Location is too long" } as const;
  if (minCgpa === null || minCgpa < 0 || minCgpa > 10) {
    return { error: "Minimum CGPA must be between 0 and 10" } as const;
  }
  if (
    maxActiveBacklogs === null ||
    !Number.isInteger(maxActiveBacklogs) ||
    maxActiveBacklogs < 0 ||
    maxActiveBacklogs > 60
  ) {
    return { error: "Max backlogs must be a whole number between 0 and 60" } as const;
  }

  let ctcLpa: number | null = null;
  if (body.ctcLpa !== undefined && body.ctcLpa !== null && String(body.ctcLpa).trim() !== "") {
    ctcLpa = parseFiniteNumber(body.ctcLpa);
    if (ctcLpa === null || ctcLpa < 0 || ctcLpa > 500) {
      return { error: "Package (LPA) must be between 0 and 500" } as const;
    }
  }

  let lastDate: Date | null = null;
  if (body.lastDate !== undefined && body.lastDate !== null && String(body.lastDate).trim() !== "") {
    lastDate = new Date(String(body.lastDate));
    if (isNaN(lastDate.getTime())) return { error: "Last date is not valid" } as const;
  }

  return {
    companyName,
    jobRole,
    minCgpa,
    maxActiveBacklogs,
    details: details === "" ? null : details,
    ctcLpa,
    location: location === "" ? null : location,
    lastDate,
  } as const;
}

export function isPastDeadline(lastDate: Date | string | null): boolean {
  if (!lastDate) return false;
  const deadline = new Date(lastDate);
  if (Number.isNaN(deadline.getTime())) return false;
  if (
    deadline.getUTCHours() === 0 &&
    deadline.getUTCMinutes() === 0 &&
    deadline.getUTCSeconds() === 0 &&
    deadline.getUTCMilliseconds() === 0
  ) {
    deadline.setUTCHours(23, 59, 59, 999);
  }
  return Date.now() > deadline.getTime();
}

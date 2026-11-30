import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { parseId } from "@/lib/api";
import { isStaff, type Role } from "@/lib/roles";

export type CurrentUser = {
  id: number;
  email: string;
  role: Role;
};

export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getSession();
  if (!session) {
    return null;
  }
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: { id: true, email: true, role: true, status: true },
  });
  // Pending / disabled accounts (e.g. an unapproved recruiter) never count as logged in.
  if (!user || user.status !== "ACTIVE") {
    return null;
  }
  return { id: user.id, email: user.email, role: user.role };
}

// Company a recruiter is linked to (set when the Placement Head approves them).
export async function getRecruiterCompanyId(userId: number): Promise<number | null> {
  const profile = await prisma.recruiterProfile.findUnique({
    where: { userId },
    select: { companyId: true },
  });
  return profile?.companyId ?? null;
}

// Staff: any drive. Recruiter: only drives of their own company.
export async function canManageDrive(user: CurrentUser, driveId: number) {
  if (isStaff(user.role)) {
    return true;
  }
  if (user.role !== "RECRUITER") {
    return false;
  }
  const companyId = await getRecruiterCompanyId(user.id);
  if (companyId === null) {
    return false;
  }
  const drive = await prisma.recruitmentDrive.findUnique({
    where: { id: driveId },
    select: { companyId: true },
  });
  return drive !== null && drive.companyId === companyId;
}

// Staff: any student. Student: only their own profile. Recruiters: nobody here.
export async function canAccessStudent(user: CurrentUser, studentId: number) {
  if (isStaff(user.role)) {
    return true;
  }
  if (user.role !== "STUDENT") {
    return false;
  }
  const profile = await prisma.studentProfile.findUnique({
    where: { id: studentId },
    select: { userId: true },
  });
  return profile !== null && profile.userId === user.id;
}

function hasExplicitValue(raw: unknown): boolean {
  if (raw === null || raw === undefined) return false;
  if (typeof raw === "string" && raw.trim() === "") return false;
  return true;
}

// Student: uses own profile from session, and rejects explicit attempts to read another student's id.
// Staff: must specify a valid existing studentId. Recruiters: not allowed.
export async function resolveStudentId(
  user: CurrentUser,
  requestedRaw: unknown
): Promise<{ studentId: number } | { error: string; status: number }> {
  const requestedProvided = hasExplicitValue(requestedRaw);
  const requestedId = requestedProvided ? parseId(requestedRaw) : null;

  if (requestedProvided && requestedId === null) {
    return { error: "Valid studentId is required", status: 400 };
  }

  if (user.role === "RECRUITER") {
    return { error: "This is not available for recruiter accounts", status: 403 };
  }

  if (isStaff(user.role)) {
    if (requestedId === null) {
      return { error: "Valid studentId is required", status: 400 };
    }
    const student = await prisma.studentProfile.findUnique({
      where: { id: requestedId },
      select: { id: true },
    });
    if (!student) {
      return { error: "Student not found", status: 404 };
    }
    return { studentId: student.id };
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  if (!profile) {
    return { error: "Please create your profile first", status: 404 };
  }
  if (requestedId !== null && requestedId !== profile.id) {
    return { error: "You cannot access another student's records", status: 403 };
  }
  return { studentId: profile.id };
}
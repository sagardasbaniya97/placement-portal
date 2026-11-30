import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, resolveStudentId } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { checkEligibility } from "@/lib/eligibility";

// Eligibility of one student for ALL drives (for the companies list and admin student view).
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);

    const { searchParams } = new URL(request.url);
    const r = await resolveStudentId(user, searchParams.get("studentId"));
    if ("error" in r) return jsonError(r.error, r.status);

    const student = await prisma.studentProfile.findUnique({
      where: { id: r.studentId },
      select: {
        id: true,
        name: true,
        cgpa: true,
        activeBacklogs: true,
        academicVerified: true,
      },
    });
    if (!student) return jsonError("Student not found", 404);

    const drives = await prisma.recruitmentDrive.findMany({
      where: { approvalStatus: "APPROVED" },
      include: { company: true },
      orderBy: { createdAt: "desc" },
    });

    const results = drives.map((d) => ({
      driveId: d.id,
      company: d.company.name,
      jobRole: d.jobRole,
      ctcLpa: d.ctcLpa,
      location: d.location,
      lastDate: d.lastDate,
      status: d.status,
      minCgpa: d.minCgpa,
      maxActiveBacklogs: d.maxActiveBacklogs,
      eligibility: checkEligibility(student, d),
    }));

    return NextResponse.json({ student, results });
  } catch (error) {
    console.error(error);
    return jsonError("Could not check eligibility", 500);
  }
}

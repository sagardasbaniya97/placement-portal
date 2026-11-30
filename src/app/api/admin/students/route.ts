import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/roles";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, parseFiniteNumber, parseId, parseJson } from "@/lib/api";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (!isStaff(user.role)) return jsonError("Admins only", 403);

    const students = await prisma.studentProfile.findMany({
      orderBy: { name: "asc" },
      include: {
        user: { select: { email: true } },
        resume: { select: { fileName: true, size: true, updatedAt: true } },
        _count: {
          select: {
            proofs: { where: { status: "pending" } },
            assessments: true,
            tasks: true,
            applications: true,
          },
        },
        tasks: { select: { status: true } },
      },
    });

    return NextResponse.json(
      students.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.user?.email ?? null,
        phone: s.phone,
        branch: s.branch,
        year: s.year,
        enrollmentNo: s.enrollmentNo,
        cgpa: s.cgpa,
        activeBacklogs: s.activeBacklogs,
        academicVerified: s.academicVerified,
        resume: s.resume,
        pendingProofs: s._count.proofs,
        assessmentCount: s._count.assessments,
        applicationCount: s._count.applications,
        tasksTotal: s._count.tasks,
        tasksDone: s.tasks.filter((t) => t.status === "done").length,
      }))
    );
  } catch (error) {
    console.error(error);
    return jsonError("Could not load students", 500);
  }
}

// Only the placement cell enters and verifies official academic records.
export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (!isStaff(user.role)) return jsonError("Admins only", 403);

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const studentId = parseId(body.studentId);
    const cgpa = parseFiniteNumber(body.cgpa);
    const activeBacklogs = parseFiniteNumber(body.activeBacklogs);

    if (!studentId) return jsonError("Valid studentId is required", 400);
    if (cgpa === null || cgpa < 0 || cgpa > 10) {
      return jsonError("CGPA must be between 0 and 10", 400);
    }
    if (
      activeBacklogs === null ||
      !Number.isInteger(activeBacklogs) ||
      activeBacklogs < 0 ||
      activeBacklogs > 60
    ) {
      return jsonError("Backlogs must be a whole number between 0 and 60", 400);
    }

    const existing = await prisma.studentProfile.findUnique({ where: { id: studentId } });
    if (!existing) return jsonError("Student not found", 404);

    const updated = await prisma.studentProfile.update({
      where: { id: studentId },
      data: { cgpa, activeBacklogs, academicVerified: true },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return jsonError("Could not update student", 500);
  }
}
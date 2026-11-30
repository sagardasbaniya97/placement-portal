import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getRecruiterCompanyId } from "@/lib/auth";
import { jsonError } from "@/lib/api";
import { getSkillGapRows } from "@/lib/skillGapData";
import { computeReadiness } from "@/lib/readiness";

// Applicants for the recruiter's own company drives, with an explainable readiness estimate.
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (user.role !== "RECRUITER") return jsonError("Recruiters only", 403);

    const companyId = await getRecruiterCompanyId(user.id);
    if (companyId === null) return NextResponse.json([]);

    const applications = await prisma.application.findMany({
      where: { drive: { companyId, approvalStatus: "APPROVED" } },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            enrollmentNo: true,
            branch: true,
            year: true,
            cgpa: true,
            activeBacklogs: true,
            academicVerified: true,
            phone: true,
            user: { select: { email: true } },
            resume: { select: { fileName: true, size: true } },
          },
        },
        drive: { include: { company: true } },
        history: { orderBy: { createdAt: "asc" } },
      },
      orderBy: { appliedAt: "desc" },
    });

    const withReadiness = await Promise.all(
      applications.map(async (a) => {
        const data = await getSkillGapRows(a.studentId, a.driveId);
        const readiness = data ? computeReadiness(data.rows) : null;
        return {
          ...a,
          readiness: readiness
            ? { score: readiness.score, band: readiness.band, message: readiness.message }
            : null,
        };
      })
    );

    return NextResponse.json(withReadiness);
  } catch (error) {
    console.error(error);
    return jsonError("Could not load applicants", 500);
  }
}

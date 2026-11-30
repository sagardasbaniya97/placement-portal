import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getRecruiterCompanyId } from "@/lib/auth";
import { jsonError, parseId, parseJson } from "@/lib/api";
import { validateDriveFields } from "@/lib/driveFields";

// Resolves the logged-in recruiter and their approved company, or an error response.
async function requireRecruiter() {
  const user = await getCurrentUser();
  if (!user) return { error: jsonError("Please log in", 401) } as const;
  if (user.role !== "RECRUITER") return { error: jsonError("Recruiters only", 403) } as const;

  const companyId = await getRecruiterCompanyId(user.id);
  if (companyId === null) {
    return { error: jsonError("Your account is not linked to a company yet", 403) } as const;
  }
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) return { error: jsonError("Company not found", 404) } as const;
  return { user, company } as const;
}

// Recruiter: all drives of my company (any approval state) with applicant counts.
export async function GET() {
  try {
    const r = await requireRecruiter();
    if ("error" in r) return r.error;

    const drives = await prisma.recruitmentDrive.findMany({
      where: { companyId: r.company.id },
      include: {
        company: true,
        requirements: { include: { skill: true } },
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(drives);
  } catch (error) {
    console.error(error);
    return jsonError("Could not load drives", 500);
  }
}

// Recruiter posts a drive. It stays PENDING until the Placement Head approves it.
export async function POST(request: Request) {
  try {
    const r = await requireRecruiter();
    if ("error" in r) return r.error;

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    // The company is always the recruiter's own, never taken from the request.
    const fields = validateDriveFields(body, r.company.name);
    if ("error" in fields) return jsonError(fields.error ?? "Invalid drive data", 400);

    const drive = await prisma.recruitmentDrive.create({
      data: {
        companyId: r.company.id,
        jobRole: fields.jobRole,
        minCgpa: fields.minCgpa,
        maxActiveBacklogs: fields.maxActiveBacklogs,
        details: fields.details,
        ctcLpa: fields.ctcLpa,
        location: fields.location,
        lastDate: fields.lastDate,
        approvalStatus: "PENDING",
        postedById: r.user.id,
      },
      include: { company: true, requirements: { include: { skill: true } }, _count: { select: { applications: true } } },
    });
    return NextResponse.json(drive, { status: 201 });
  } catch (error) {
    console.error(error);
    return jsonError("Could not save drive", 500);
  }
}

// Open/close an approved drive, or edit a drive that is not approved yet.
export async function PATCH(request: Request) {
  try {
    const r = await requireRecruiter();
    if ("error" in r) return r.error;

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const driveId = parseId(body.driveId);
    if (!driveId) return jsonError("Valid driveId is required", 400);

    const existing = await prisma.recruitmentDrive.findUnique({ where: { id: driveId } });
    if (!existing || existing.companyId !== r.company.id) {
      return jsonError("Drive not found", 404);
    }

    const include = {
      company: true,
      requirements: { include: { skill: true } },
      _count: { select: { applications: true } },
    } as const;

    // Status-only update (open / close)
    if (body.status !== undefined && body.jobRole === undefined) {
      if (existing.approvalStatus !== "APPROVED") {
        return jsonError("Only approved drives can be opened or closed", 409);
      }
      const newStatus = body.status;
      if (newStatus !== "open" && newStatus !== "closed") {
        return jsonError("Status must be open or closed", 400);
      }
      const updated = await prisma.recruitmentDrive.update({
        where: { id: driveId },
        data: { status: newStatus },
        include,
      });
      return NextResponse.json(updated);
    }

    // Editing details: only before approval, so students never see silent changes to a live drive.
    if (existing.approvalStatus === "APPROVED") {
      return jsonError(
        "An approved drive cannot be edited. You can open or close it, or contact the Placement Head.",
        409
      );
    }

    const fields = validateDriveFields(body, r.company.name);
    if ("error" in fields) return jsonError(fields.error ?? "Invalid drive data", 400);

    const updated = await prisma.recruitmentDrive.update({
      where: { id: driveId },
      data: {
        jobRole: fields.jobRole,
        minCgpa: fields.minCgpa,
        maxActiveBacklogs: fields.maxActiveBacklogs,
        details: fields.details,
        ctcLpa: fields.ctcLpa,
        location: fields.location,
        lastDate: fields.lastDate,
        // re-submitting a rejected drive sends it back for review
        approvalStatus: "PENDING",
        reviewNote: null,
      },
      include,
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return jsonError("Could not update drive", 500);
  }
}

export async function DELETE(request: Request) {
  try {
    const r = await requireRecruiter();
    if ("error" in r) return r.error;

    const { searchParams } = new URL(request.url);
    const driveId = parseId(searchParams.get("driveId"));
    if (!driveId) return jsonError("Valid driveId is required", 400);

    const existing = await prisma.recruitmentDrive.findUnique({
      where: { id: driveId },
      include: { _count: { select: { applications: true } } },
    });
    if (!existing || existing.companyId !== r.company.id) {
      return jsonError("Drive not found", 404);
    }
    if (existing._count.applications > 0) {
      return jsonError("Cannot delete a drive that has applications. Close it instead.", 409);
    }

    await prisma.$transaction([
      prisma.preparationTask.deleteMany({ where: { driveId } }),
      prisma.driveRequirement.deleteMany({ where: { driveId } }),
      prisma.recruitmentDrive.delete({ where: { id: driveId } }),
    ]);
    return NextResponse.json({ deleted: true, id: driveId });
  } catch (error) {
    console.error(error);
    return jsonError("Could not delete drive", 500);
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, parseId, parseJson } from "@/lib/api";
import { validateDriveFields } from "@/lib/driveFields";
import { isStaff } from "@/lib/roles";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);

    if (user.role === "RECRUITER") {
      return jsonError("Recruiters use /api/recruiter/drives", 403);
    }

    // Students only ever see drives the Placement Head has approved.
    const drives = await prisma.recruitmentDrive.findMany({
      where: isStaff(user.role) ? {} : { approvalStatus: "APPROVED" },
      include: { company: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(drives);
  } catch (error) {
    console.error(error);
    return jsonError("Could not load drives", 500);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (!isStaff(user.role)) return jsonError("Only the placement cell can add drives", 403);

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const fields = validateDriveFields(body);
    if ("error" in fields) return jsonError(fields.error ?? "Invalid drive data", 400);

    // Same company with different capital letters is treated as the same company
    const existing = await prisma.company.findFirst({
      where: { name: { equals: fields.companyName, mode: "insensitive" } },
    });

    const drive = await prisma.recruitmentDrive.create({
      data: {
        jobRole: fields.jobRole,
        minCgpa: fields.minCgpa,
        maxActiveBacklogs: fields.maxActiveBacklogs,
        details: fields.details,
        ctcLpa: fields.ctcLpa,
        location: fields.location,
        lastDate: fields.lastDate,
        company: existing
          ? { connect: { id: existing.id } }
          : { create: { name: fields.companyName } },
      },
      include: { company: true },
    });
    return NextResponse.json(drive, { status: 201 });
  } catch (error) {
    console.error(error);
    return jsonError("Could not save drive", 500);
  }
}

// Placement cell opens/closes a drive or updates its details.
export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (!isStaff(user.role)) return jsonError("Only the placement cell can change drives", 403);

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const driveId = parseId(body.driveId);
    if (!driveId) return jsonError("Valid driveId is required", 400);

    const existing = await prisma.recruitmentDrive.findUnique({ where: { id: driveId } });
    if (!existing) return jsonError("Drive not found", 404);

    // Status-only update
    if (body.status !== undefined && body.jobRole === undefined) {
      const status = body.status;
      if (status !== "open" && status !== "closed") {
        return jsonError("Status must be open or closed", 400);
      }
      const updated = await prisma.recruitmentDrive.update({
        where: { id: driveId },
        data: { status },
        include: { company: true },
      });
      return NextResponse.json(updated);
    }

    const fields = validateDriveFields(body);
    if ("error" in fields) return jsonError(fields.error ?? "Invalid drive data", 400);

    let status = existing.status;
    if (body.status !== undefined) {
      if (body.status !== "open" && body.status !== "closed") {
        return jsonError("Status must be open or closed", 400);
      }
      status = body.status;
    }

    const company = await prisma.company.findFirst({
      where: { name: { equals: fields.companyName, mode: "insensitive" } },
    });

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
        status,
        company: company
          ? { connect: { id: company.id } }
          : { create: { name: fields.companyName } },
      },
      include: { company: true },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return jsonError("Could not update drive", 500);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (!isStaff(user.role)) return jsonError("Only the placement cell can delete drives", 403);

    const { searchParams } = new URL(request.url);
    const driveId = parseId(searchParams.get("driveId"));
    if (!driveId) return jsonError("Valid driveId is required", 400);

    const existing = await prisma.recruitmentDrive.findUnique({
      where: { id: driveId },
      include: { _count: { select: { applications: true } } },
    });
    if (!existing) return jsonError("Drive not found", 404);
    if (existing._count.applications > 0) {
      return jsonError("Cannot delete a drive that has student applications. Close the drive instead.", 409);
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

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHead } from "@/lib/headAuth";
import { jsonError, parseId, parseJson, text } from "@/lib/api";

// Drives posted by recruiters (newest first), so the head can approve or reject them.
export async function GET() {
  try {
    const auth = await requireHead();
    if ("error" in auth) return auth.error;

    const drives = await prisma.recruitmentDrive.findMany({
      where: { postedById: { not: null } },
      include: {
        company: true,
        requirements: { include: { skill: true } },
        postedBy: { select: { email: true, recruiter: { select: { name: true } } } },
      },
      orderBy: [{ createdAt: "desc" }],
    });
    return NextResponse.json(drives);
  } catch (error) {
    console.error(error);
    return jsonError("Could not load drives", 500);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireHead();
    if ("error" in auth) return auth.error;

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const driveId = parseId(body.driveId);
    const decision = body.decision;
    const note = text(body.note);
    if (!driveId) return jsonError("Valid driveId is required", 400);
    if (decision !== "APPROVED" && decision !== "REJECTED") {
      return jsonError("Decision must be APPROVED or REJECTED", 400);
    }
    if (decision === "REJECTED" && note === "") {
      return jsonError("Please give a reason for rejecting", 400);
    }
    if (note.length > 300) return jsonError("Note is too long (max 300 characters)", 400);

    const existing = await prisma.recruitmentDrive.findUnique({ where: { id: driveId } });
    if (!existing) return jsonError("Drive not found", 404);

    const updated = await prisma.recruitmentDrive.update({
      where: { id: driveId },
      data: { approvalStatus: decision, reviewNote: note === "" ? null : note },
      include: { company: true },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return jsonError("Could not review drive", 500);
  }
}

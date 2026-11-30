import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canAccessStudent, getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { jsonError, parseId, parseJson, text } from "@/lib/api";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (!isStaff(user.role)) return jsonError("Only the placement cell can review proofs", 403);

    const { id } = await context.params;
    const proofId = parseId(id);
    if (!proofId) return jsonError("Valid proof id is required", 400);

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const status = body.status;
    const note = text(body.note);

    if (status !== "verified" && status !== "rejected") {
      return jsonError("Status must be verified or rejected", 400);
    }
    if (status === "rejected" && note === "") {
      return jsonError("Please give a reason for rejecting", 400);
    }
    if (note.length > 300) return jsonError("Note is too long (max 300 characters)", 400);

    const existing = await prisma.skillProof.findUnique({ where: { id: proofId } });
    if (!existing) return jsonError("Proof not found", 404);
    if (existing.status !== "pending") return jsonError("This proof was already reviewed", 409);

    const updated = await prisma.skillProof.update({
      where: { id: proofId },
      data: { status, reviewerNote: note === "" ? null : note, reviewedAt: new Date() },
      include: { skill: true },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return jsonError("Could not review proof", 500);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);

    const { id } = await context.params;
    const proofId = parseId(id);
    if (!proofId) return jsonError("Valid proof id is required", 400);

    const existing = await prisma.skillProof.findUnique({ where: { id: proofId } });
    if (!existing) return jsonError("Proof not found", 404);

    if (!(await canAccessStudent(user, existing.studentId))) {
      return jsonError("You cannot delete another student's proof", 403);
    }

    await prisma.skillProof.delete({ where: { id: proofId } });
    return NextResponse.json({ deleted: true, id: proofId });
  } catch (error) {
    console.error(error);
    return jsonError("Could not delete proof", 500);
  }
}

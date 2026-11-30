import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, resolveStudentId } from "@/lib/auth";
import { jsonError, parseFiniteNumber, parseId, parseJson } from "@/lib/api";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);

    const { searchParams } = new URL(request.url);
    const r = await resolveStudentId(user, searchParams.get("studentId"));
    if ("error" in r) return jsonError(r.error, r.status);

    const skills = await prisma.studentSkill.findMany({
      where: { studentId: r.studentId },
      include: { skill: true },
      orderBy: { skillId: "asc" },
    });
    return NextResponse.json(skills);
  } catch (error) {
    console.error(error);
    return jsonError("Could not load skills", 500);
  }
}

// A student states their own claim. It stays "unverified" until there is evidence.
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (user.role !== "STUDENT") return jsonError("Students only", 403);

    const r = await resolveStudentId(user, null);
    if ("error" in r) return jsonError(r.error, r.status);

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const skillId = parseId(body.skillId);
    const selfReportedLevel = parseFiniteNumber(body.selfReportedLevel);

    if (!skillId) return jsonError("Valid skillId is required", 400);
    if (selfReportedLevel === null || ![1, 2, 3].includes(selfReportedLevel)) {
      return jsonError("Level must be 1, 2 or 3", 400);
    }

    const skill = await prisma.skill.findUnique({ where: { id: skillId } });
    if (!skill) return jsonError("Skill not found", 404);

    const studentId = r.studentId;
    const saved = await prisma.studentSkill.upsert({
      where: { studentId_skillId: { studentId, skillId } },
      update: { selfReportedLevel },
      create: { studentId, skillId, selfReportedLevel },
      include: { skill: true },
    });
    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    console.error(error);
    return jsonError("Could not save skill", 500);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (user.role !== "STUDENT") return jsonError("Students only", 403);

    const r = await resolveStudentId(user, null);
    if ("error" in r) return jsonError(r.error, r.status);

    const { searchParams } = new URL(request.url);
    const id = parseId(searchParams.get("id"));
    if (!id) return jsonError("Valid id is required", 400);

    const existing = await prisma.studentSkill.findUnique({ where: { id } });
    if (!existing) return jsonError("Claim not found", 404);
    if (existing.studentId !== r.studentId) {
      return jsonError("You cannot delete another student's claim", 403);
    }

    await prisma.studentSkill.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error(error);
    return jsonError("Could not delete skill claim", 500);
  }
}
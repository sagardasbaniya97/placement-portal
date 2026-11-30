import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/roles";
import { getCurrentUser, resolveStudentId } from "@/lib/auth";
import { jsonError, parseFiniteNumber, parseId, parseJson } from "@/lib/api";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);

    const { searchParams } = new URL(request.url);
    const r = await resolveStudentId(user, searchParams.get("studentId"));
    if ("error" in r) return jsonError(r.error, r.status);

    const results = await prisma.assessmentResult.findMany({
      where: { studentId: r.studentId },
      include: { skill: true },
      orderBy: { takenAt: "desc" },
    });
    return NextResponse.json(results);
  } catch (error) {
    console.error(error);
    return jsonError("Could not load assessments", 500);
  }
}

// Only the placement cell records assessment results.
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (!isStaff(user.role)) {
      return jsonError("Only the placement cell can record assessment results", 403);
    }

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const studentId = parseId(body.studentId);
    const skillId = parseId(body.skillId);
    const score = parseFiniteNumber(body.score);

    if (!studentId) return jsonError("Valid studentId is required", 400);
    if (!skillId) return jsonError("Valid skillId is required", 400);
    if (score === null || !Number.isInteger(score) || score < 0 || score > 100) {
      return jsonError("Score must be a whole number between 0 and 100", 400);
    }

    const student = await prisma.studentProfile.findUnique({ where: { id: studentId } });
    if (!student) return jsonError("Student not found", 404);
    const skill = await prisma.skill.findUnique({ where: { id: skillId } });
    if (!skill) return jsonError("Skill not found", 404);

    const result = await prisma.assessmentResult.create({
      data: { studentId, skillId, score },
      include: { skill: true },
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    console.error(error);
    return jsonError("Could not save assessment", 500);
  }
}
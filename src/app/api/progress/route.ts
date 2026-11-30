import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, resolveStudentId } from "@/lib/auth";
import { jsonError } from "@/lib/api";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);

    const { searchParams } = new URL(request.url);
    const r = await resolveStudentId(user, searchParams.get("studentId"));
    if ("error" in r) return jsonError(r.error, r.status);
    const studentId = r.studentId;

    const assessments = await prisma.assessmentResult.findMany({
      where: { studentId },
      include: { skill: true },
      orderBy: { takenAt: "asc" },
    });

    const bySkill = new Map<
      number,
      { skillId: number; skillName: string; attempts: { score: number; takenAt: Date }[] }
    >();
    for (const a of assessments) {
      const entry = bySkill.get(a.skillId) ?? {
        skillId: a.skillId,
        skillName: a.skill.name,
        attempts: [],
      };
      entry.attempts.push({ score: a.score, takenAt: a.takenAt });
      bySkill.set(a.skillId, entry);
    }

    const skills = Array.from(bySkill.values()).map((s) => {
      const firstScore = s.attempts[0].score;
      const latestScore = s.attempts[s.attempts.length - 1].score;
      return {
        ...s,
        firstScore,
        latestScore,
        change: s.attempts.length > 1 ? latestScore - firstScore : null,
      };
    });

    const tasks = await prisma.preparationTask.findMany({ where: { studentId } });
    const done = tasks.filter((t) => t.status === "done").length;

    return NextResponse.json({ skills, tasks: { done, total: tasks.length } });
  } catch (error) {
    console.error(error);
    return jsonError("Could not load progress", 500);
  }
}
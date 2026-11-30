import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, canAccessStudent, resolveStudentId } from "@/lib/auth";
import { jsonError, parseId, parseJson } from "@/lib/api";
import { getSkillGapRows } from "@/lib/skillGapData";
import { planTasks } from "@/lib/planner";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);

    const { searchParams } = new URL(request.url);
    const r = await resolveStudentId(user, searchParams.get("studentId"));
    if ("error" in r) return jsonError(r.error, r.status);

    const rawDriveId = searchParams.get("driveId");
    const driveId = rawDriveId !== null ? parseId(rawDriveId) : null;
    if (rawDriveId !== null && rawDriveId !== "" && !driveId) {
      return jsonError("Valid driveId is required", 400);
    }

    const tasks = await prisma.preparationTask.findMany({
      where: { studentId: r.studentId, ...(driveId ? { driveId } : {}) },
      include: { drive: { include: { company: true } } },
      orderBy: { id: "asc" },
    });
    return NextResponse.json(tasks);
  } catch (error) {
    console.error(error);
    return jsonError("Could not load tasks", 500);
  }
}

// Generate or refresh the plan from the current skill gaps.
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const r = await resolveStudentId(user, body.studentId);
    if ("error" in r) return jsonError(r.error, r.status);

    const driveId = parseId(body.driveId);
    if (!driveId) return jsonError("Valid driveId is required", 400);

    const data = await getSkillGapRows(r.studentId, driveId);
    if (!data) return jsonError("Drive not found", 404);
    if (user.role === "STUDENT" && data.drive.approvalStatus !== "APPROVED") {
      return jsonError("Drive not found", 404);
    }

    const studentId = r.studentId;
    const planned = planTasks(data.rows);
    const titles = planned.map((t) => t.title);

    await prisma.$transaction([
      prisma.preparationTask.deleteMany({
        where: { studentId, driveId, status: "pending", title: { notIn: titles } },
      }),
      prisma.preparationTask.createMany({
        data: planned.map((t) => ({
          studentId,
          driveId,
          skillId: t.skillId,
          title: t.title,
        })),
        skipDuplicates: true,
      }),
    ]);

    const tasks = await prisma.preparationTask.findMany({
      where: { studentId, driveId },
      orderBy: { id: "asc" },
    });
    return NextResponse.json(tasks);
  } catch (error) {
    console.error(error);
    return jsonError("Could not generate tasks", 500);
  }
}

// Mark a task done or pending. A student can only touch their own tasks.
export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);
    const taskId = parseId(body.taskId);
    const status = body.status;

    if (!taskId) return jsonError("Valid taskId is required", 400);
    if (status !== "pending" && status !== "done") {
      return jsonError("Status must be pending or done", 400);
    }

    const existing = await prisma.preparationTask.findUnique({ where: { id: taskId } });
    if (!existing) return jsonError("Task not found", 404);
    if (!(await canAccessStudent(user, existing.studentId))) {
      return jsonError("Not allowed", 403);
    }

    const updated = await prisma.preparationTask.update({
      where: { id: taskId },
      data: { status, completedAt: status === "done" ? new Date() : null },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return jsonError("Could not update task", 500);
  }
}
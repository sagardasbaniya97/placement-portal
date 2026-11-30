import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isStaff } from "@/lib/roles";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, parseId, parseJson, text } from "@/lib/api";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);

    const skills = await prisma.skill.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: {
            requirements: true,
            studentSkills: true,
            assessments: true,
            proofs: true,
            tasks: true,
          },
        },
      },
    });
    return NextResponse.json(skills);
  } catch (error) {
    console.error(error);
    return jsonError("Could not load skills", 500);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (!isStaff(user.role)) return jsonError("Only the placement cell can add skills", 403);

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const name = text(body.name);
    if (name === "" || name.length > 50) {
      return jsonError("Skill name is required (max 50 characters)", 400);
    }

    const existing = await prisma.skill.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
    });
    if (existing) return jsonError(`Skill "${existing.name}" already exists`, 409);

    const skill = await prisma.skill.create({ data: { name } });
    return NextResponse.json(skill, { status: 201 });
  } catch (error) {
    console.error(error);
    return jsonError("Could not save skill", 500);
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (!isStaff(user.role)) return jsonError("Only the placement cell can delete skills", 403);

    const { searchParams } = new URL(request.url);
    const id = parseId(searchParams.get("id"));
    if (!id) return jsonError("Valid skill id is required", 400);

    const existing = await prisma.skill.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            requirements: true,
            studentSkills: true,
            assessments: true,
            proofs: true,
            tasks: true,
          },
        },
      },
    });
    if (!existing) return jsonError("Skill not found", 404);

    const refs =
      existing._count.requirements +
      existing._count.studentSkills +
      existing._count.assessments +
      existing._count.proofs +
      existing._count.tasks;
    if (refs > 0) {
      return jsonError("Cannot delete a skill that is already in use", 409);
    }

    await prisma.skill.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    console.error(error);
    return jsonError("Could not delete skill", 500);
  }
}

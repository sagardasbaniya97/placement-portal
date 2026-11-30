import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, resolveStudentId } from "@/lib/auth";
import { isSafeUrl, jsonError, parseFiniteNumber, parseId, parseJson, text } from "@/lib/api";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);

    const { searchParams } = new URL(request.url);
    const r = await resolveStudentId(user, searchParams.get("studentId"));
    if ("error" in r) return jsonError(r.error, r.status);

    const proofs = await prisma.skillProof.findMany({
      where: { studentId: r.studentId },
      include: { skill: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(proofs);
  } catch (error) {
    console.error(error);
    return jsonError("Could not load proofs", 500);
  }
}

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
    const level = parseFiniteNumber(body.level);
    const type = text(body.type);
    const title = text(body.title);
    const issuer = text(body.issuer);
    const link = text(body.link);

    if (!skillId) return jsonError("Valid skillId is required", 400);
    if (level === null || ![1, 2, 3].includes(level)) {
      return jsonError("Level must be 1, 2 or 3", 400);
    }
    if (type !== "certificate" && type !== "project") {
      return jsonError("Type must be certificate or project", 400);
    }
    if (title === "" || title.length > 150) {
      return jsonError("Title is required (max 150 characters)", 400);
    }
    if (issuer.length > 100) {
      return jsonError("Issuer is too long (max 100 characters)", 400);
    }
    if (link === "" || link.length > 500 || !isSafeUrl(link)) {
      return jsonError("Enter a valid http:// or https:// link", 400);
    }

    const skill = await prisma.skill.findUnique({ where: { id: skillId } });
    if (!skill) return jsonError("Skill not found", 404);

    const proof = await prisma.skillProof.create({
      data: {
        studentId: r.studentId,
        skillId,
        level,
        type,
        title,
        issuer: issuer === "" ? null : issuer,
        link,
        status: "pending",
      },
      include: { skill: true },
    });

    return NextResponse.json(proof, { status: 201 });
  } catch (error) {
    console.error(error);
    return jsonError("Could not submit proof", 500);
  }
}

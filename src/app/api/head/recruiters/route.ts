import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireHead } from "@/lib/headAuth";
import { jsonError, parseId, parseJson, text } from "@/lib/api";

export async function GET() {
  try {
    const auth = await requireHead();
    if ("error" in auth) return auth.error;

    const recruiters = await prisma.recruiterProfile.findMany({
      include: {
        user: { select: { email: true, status: true, createdAt: true } },
        company: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      recruiters.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.user.email,
        designation: r.designation,
        phone: r.phone,
        companyName: r.companyName,
        company: r.company,
        status: r.user.status,
        reviewNote: r.reviewNote,
        requestedAt: r.createdAt,
        approvedAt: r.approvedAt,
      }))
    );
  } catch (error) {
    console.error(error);
    return jsonError("Could not load recruiters", 500);
  }
}

// action: approve (pending or disabled -> active), reject (pending -> disabled), disable (active -> disabled)
export async function PATCH(request: Request) {
  try {
    const auth = await requireHead();
    if ("error" in auth) return auth.error;

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const recruiterId = parseId(body.recruiterId);
    const action = body.action;
    const note = text(body.note);
    if (!recruiterId) return jsonError("Valid recruiterId is required", 400);
    if (action !== "approve" && action !== "reject" && action !== "disable") {
      return jsonError("Action must be approve, reject or disable", 400);
    }
    if (note.length > 300) return jsonError("Note is too long (max 300 characters)", 400);
    if ((action === "reject" || action === "disable") && note === "") {
      return jsonError("Please give a short reason", 400);
    }

    const recruiter = await prisma.recruiterProfile.findUnique({
      where: { id: recruiterId },
      include: { user: { select: { id: true, status: true } } },
    });
    if (!recruiter) return jsonError("Recruiter not found", 404);
    const current = recruiter.user.status;

    if (action === "approve") {
      if (current === "ACTIVE") return jsonError("This recruiter is already approved", 409);

      // Same company with different capital letters is the same company.
      const existingCompany = await prisma.company.findFirst({
        where: { name: { equals: recruiter.companyName, mode: "insensitive" } },
      });

      await prisma.$transaction(async (tx) => {
        const company =
          recruiter.companyId !== null
            ? { id: recruiter.companyId }
            : existingCompany ?? (await tx.company.create({ data: { name: recruiter.companyName } }));
        await tx.recruiterProfile.update({
          where: { id: recruiterId },
          data: {
            companyId: company.id,
            reviewNote: note === "" ? null : note,
            approvedAt: new Date(),
            approvedById: auth.user.id,
          },
        });
        await tx.user.update({ where: { id: recruiter.user.id }, data: { status: "ACTIVE" } });
      });
    } else if (action === "reject") {
      if (current !== "PENDING") return jsonError("Only pending requests can be rejected", 409);
      await prisma.$transaction([
        prisma.recruiterProfile.update({ where: { id: recruiterId }, data: { reviewNote: note } }),
        prisma.user.update({ where: { id: recruiter.user.id }, data: { status: "DISABLED" } }),
      ]);
    } else {
      if (current !== "ACTIVE") return jsonError("Only active recruiters can be disabled", 409);
      await prisma.$transaction([
        prisma.recruiterProfile.update({ where: { id: recruiterId }, data: { reviewNote: note } }),
        prisma.user.update({ where: { id: recruiter.user.id }, data: { status: "DISABLED" } }),
      ]);
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error(error);
    return jsonError("Could not update recruiter", 500);
  }
}

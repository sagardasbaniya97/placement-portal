import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { requireHead } from "@/lib/headAuth";
import { isDuplicateError, jsonError, parseId, parseJson } from "@/lib/api";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET() {
  try {
    const auth = await requireHead();
    if ("error" in auth) return auth.error;

    const staff = await prisma.user.findMany({
      where: { role: { in: ["ADMIN", "PLACEMENT_HEAD"] } },
      select: { id: true, email: true, role: true, status: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    });
    return NextResponse.json(staff);
  } catch (error) {
    console.error(error);
    return jsonError("Could not load staff", 500);
  }
}

// Head creates Placement Cell (ADMIN) accounts, or another Placement Head.
export async function POST(request: Request) {
  try {
    const auth = await requireHead();
    if ("error" in auth) return auth.error;

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const role = body.role;

    if (email.length > 254 || !EMAIL_PATTERN.test(email)) return jsonError("Enter a valid email", 400);
    if (password.length < 12 || password.length > 72) {
      return jsonError("Staff passwords must be 12 to 72 characters", 400);
    }
    if (role !== "ADMIN" && role !== "PLACEMENT_HEAD") {
      return jsonError("Role must be ADMIN or PLACEMENT_HEAD", 400);
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return jsonError("An account with this email already exists", 409);

    const passwordHash = await bcrypt.hash(password, 12);
    const created = await prisma.user.create({
      data: { email, passwordHash, role, status: "ACTIVE" },
      select: { id: true, email: true, role: true, status: true, createdAt: true },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    if (isDuplicateError(error)) return jsonError("An account with this email already exists", 409);
    console.error(error);
    return jsonError("Could not create account", 500);
  }
}

// Enable or disable a staff account. You cannot lock yourself out or remove the last head.
export async function PATCH(request: Request) {
  try {
    const auth = await requireHead();
    if ("error" in auth) return auth.error;

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const userId = parseId(body.userId);
    const status = body.status;
    if (!userId) return jsonError("Valid userId is required", 400);
    if (status !== "ACTIVE" && status !== "DISABLED") {
      return jsonError("Status must be ACTIVE or DISABLED", 400);
    }
    if (userId === auth.user.id) {
      return jsonError("You cannot change your own account status", 400);
    }

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target || (target.role !== "ADMIN" && target.role !== "PLACEMENT_HEAD")) {
      return jsonError("Staff account not found", 404);
    }

    if (status === "DISABLED" && target.role === "PLACEMENT_HEAD") {
      const otherHeads = await prisma.user.count({
        where: { role: "PLACEMENT_HEAD", status: "ACTIVE", id: { not: userId } },
      });
      if (otherHeads === 0) return jsonError("There must be at least one active Placement Head", 409);
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { status },
      select: { id: true, email: true, role: true, status: true, createdAt: true },
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return jsonError("Could not update account", 500);
  }
}

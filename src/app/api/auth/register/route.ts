import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";
import { isDuplicateError, jsonError, parseJson } from "@/lib/api";
import { checkRateLimit, clearRateLimit } from "@/lib/rateLimit";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      return jsonError("Enter a valid email", 400);
    }
    if (password.length < 8 || password.length > 72) {
      return jsonError("Password must be 8 to 72 characters", 400);
    }

    const limit = checkRateLimit(`register:${email}`, 8, 10 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError(
        `Too many attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s).`,
        429
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return jsonError("An account with this email already exists", 409);
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // role is NEVER taken from the request. Public registration is always STUDENT.
    const user = await prisma.user.create({
      data: { email, passwordHash, role: "STUDENT" },
    });

    clearRateLimit(`register:${email}`);
    await createSession(user.id);
    return NextResponse.json(
      { id: user.id, email: user.email, role: user.role },
      { status: 201 }
    );
  } catch (error) {
    if (isDuplicateError(error)) {
      return jsonError("An account with this email already exists", 409);
    }
    console.error(error);
    return jsonError("Could not register", 500);
  }
}
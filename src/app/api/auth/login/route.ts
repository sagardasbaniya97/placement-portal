import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";
import { jsonError, parseJson } from "@/lib/api";
import { checkRateLimit, clearRateLimit } from "@/lib/rateLimit";

export async function POST(request: Request) {
  try {
    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return jsonError("Email and password are required", 400);
    }

    const key = `login:${email}`;
    const limit = checkRateLimit(key, 8, 10 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError(
        `Too many attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s).`,
        429
      );
    }

    const user = await prisma.user.findUnique({ where: { email } });
    const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
    if (!user || !ok) return jsonError("Invalid email or password", 401);

    if (user.status === "PENDING") {
      return jsonError(
        "Your account is waiting for approval by the Placement Head. You can log in once it is approved.",
        403
      );
    }
    if (user.status === "DISABLED") {
      return jsonError("This account has been disabled. Please contact the placement cell.", 403);
    }

    clearRateLimit(key);
    await createSession(user.id);
    return NextResponse.json({ id: user.id, email: user.email, role: user.role });
  } catch (error) {
    console.error(error);
    return jsonError("Could not log in", 500);
  }
}
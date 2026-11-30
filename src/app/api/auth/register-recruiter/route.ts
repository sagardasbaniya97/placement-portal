import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { isDuplicateError, jsonError, parseJson, text } from "@/lib/api";
import { checkRateLimit, clearRateLimit } from "@/lib/rateLimit";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+\-\s()]{7,20}$/;

// Recruiters sign up themselves, but the account stays PENDING (no login, no session)
// until the Placement Head approves it.
export async function POST(request: Request) {
  try {
    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);

    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const name = text(body.name);
    const companyName = text(body.companyName);
    const designation = text(body.designation);
    const phone = text(body.phone);

    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      return jsonError("Enter a valid work email", 400);
    }
    if (password.length < 8 || password.length > 72) {
      return jsonError("Password must be 8 to 72 characters", 400);
    }
    if (name === "" || name.length > 100) {
      return jsonError("Your name is required (max 100 characters)", 400);
    }
    if (companyName === "" || companyName.length > 100) {
      return jsonError("Company name is required (max 100 characters)", 400);
    }
    if (designation.length > 100) return jsonError("Designation is too long", 400);
    if (phone !== "" && !PHONE_PATTERN.test(phone)) {
      return jsonError("Enter a valid phone number (7 to 20 digits/characters)", 400);
    }

    const limit = checkRateLimit(`register-recruiter:${email}`, 5, 10 * 60 * 1000);
    if (!limit.allowed) {
      return jsonError(
        `Too many attempts. Try again in ${Math.ceil(limit.retryAfterSeconds / 60)} minute(s).`,
        429
      );
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return jsonError("An account with this email already exists", 409);

    const passwordHash = await bcrypt.hash(password, 10);

    await prisma.user.create({
      data: {
        email,
        passwordHash,
        role: "RECRUITER",
        status: "PENDING",
        recruiter: {
          create: {
            name,
            companyName,
            designation: designation === "" ? null : designation,
            phone: phone === "" ? null : phone,
          },
        },
      },
    });

    clearRateLimit(`register-recruiter:${email}`);
    return NextResponse.json({ ok: true, status: "PENDING" }, { status: 201 });
  } catch (error) {
    if (isDuplicateError(error)) {
      return jsonError("An account with this email already exists", 409);
    }
    console.error(error);
    return jsonError("Could not register", 500);
  }
}

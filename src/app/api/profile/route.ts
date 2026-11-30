import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { jsonError, text, isDuplicateError, parseFiniteNumber, parseJson } from "@/lib/api";

type Basics = { name: string; branch: string; year: number; phone: string | null };

const PHONE_PATTERN = /^[0-9+\-\s()]{7,20}$/;

function checkBasics(
  body: Record<string, unknown>
): { error: string } | Basics {
  const name = text(body.name);
  const branch = text(body.branch);
  const year = parseFiniteNumber(body.year);
  const phoneRaw = text(body.phone);
  if (name === "" || name.length > 100) {
    return { error: "Name is required (max 100 characters)" };
  }
  if (branch === "" || branch.length > 60) {
    return { error: "Branch is required (max 60 characters)" };
  }
  if (year === null || !Number.isInteger(year) || year < 1 || year > 6) {
    return { error: "Year must be a whole number between 1 and 6" };
  }
  if (phoneRaw !== "" && !PHONE_PATTERN.test(phoneRaw)) {
    return { error: "Enter a valid phone number (7 to 20 digits/characters)" };
  }
  return { name, branch, year, phone: phoneRaw === "" ? null : phoneRaw };
}

// A student sees only their own profile (null if not created yet).
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (user.role !== "STUDENT") return jsonError("Students only", 403);

    const profile = await prisma.studentProfile.findUnique({
      where: { userId: user.id },
      include: {
        resume: {
          select: { fileName: true, mimeType: true, size: true, updatedAt: true },
        },
      },
    });
    return NextResponse.json(profile);
  } catch (error) {
    console.error(error);
    return jsonError("Could not load profile", 500);
  }
}

// Student creates their profile once. CGPA and backlogs are NOT set here.
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (user.role !== "STUDENT") return jsonError("Students only", 403);

    const existing = await prisma.studentProfile.findUnique({
      where: { userId: user.id },
    });
    if (existing) return jsonError("You already have a profile", 409);

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);
    const basics = checkBasics(body);
    if ("error" in basics) return jsonError(basics.error, 400);

    const enrollmentNo = text(body.enrollmentNo);
    if (enrollmentNo.length < 3 || enrollmentNo.length > 30) {
      return jsonError("Enrollment number must be 3 to 30 characters", 400);
    }

    const profile = await prisma.studentProfile.create({
      data: { ...basics, enrollmentNo, userId: user.id },
    });
    return NextResponse.json(profile, { status: 201 });
  } catch (error) {
    if (isDuplicateError(error)) {
      return jsonError("This enrollment number is already registered", 409);
    }
    console.error(error);
    return jsonError("Could not save profile", 500);
  }
}

// Student edits name, branch and year only (never CGPA or backlogs).
export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (user.role !== "STUDENT") return jsonError("Students only", 403);

    const body = await parseJson(request);
    if (!body) return jsonError("Invalid request body", 400);
    const basics = checkBasics(body);
    if ("error" in basics) return jsonError(basics.error, 400);

    const existing = await prisma.studentProfile.findUnique({
      where: { userId: user.id },
    });
    if (!existing) return jsonError("Please create your profile first", 404);

    const updated = await prisma.studentProfile.update({
      where: { id: existing.id },
      data: basics,
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return jsonError("Could not update profile", 500);
  }
}
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, getRecruiterCompanyId, resolveStudentId } from "@/lib/auth";
import { jsonError, parseId } from "@/lib/api";

const MAX_RESUME_BYTES = 4 * 1024 * 1024; // 4 MB (Vercel request body limit is 4.5 MB)

function sanitizeFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "resume.pdf";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  if (!cleaned) return "resume.pdf";
  return cleaned.toLowerCase().endsWith(".pdf") ? cleaned : `${cleaned}.pdf`;
}

function isPdfBuffer(bytes: Uint8Array): boolean {
  // Check %PDF- magic header
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);

    const { searchParams } = new URL(request.url);

    let studentId: number;
    if (user.role === "RECRUITER") {
      // A recruiter can only open resumes of students who applied to one of their drives.
      const requested = parseId(searchParams.get("studentId"));
      const companyId = await getRecruiterCompanyId(user.id);
      if (!requested || companyId === null) return jsonError("Valid studentId is required", 400);
      const applied = await prisma.application.findFirst({
        where: { studentId: requested, drive: { companyId } },
        select: { id: true },
      });
      if (!applied) return jsonError("This student has not applied to your drives", 403);
      studentId = requested;
    } else {
      const r = await resolveStudentId(user, searchParams.get("studentId"));
      if ("error" in r) return jsonError(r.error, r.status);
      studentId = r.studentId;
    }

    const download = searchParams.get("download") === "1";

    if (!download) {
      const meta = await prisma.studentResume.findUnique({
        where: { studentId },
        select: { fileName: true, mimeType: true, size: true, uploadedAt: true, updatedAt: true },
      });
      return NextResponse.json(meta);
    }

    const resume = await prisma.studentResume.findUnique({
      where: { studentId },
    });
    if (!resume) return jsonError("Resume not found", 404);

    return new NextResponse(Buffer.from(resume.data), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${resume.fileName}"`,
        "Content-Length": String(resume.size),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error(error);
    return jsonError("Could not load resume", 500);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (user.role !== "STUDENT") return jsonError("Students only", 403);

    const r = await resolveStudentId(user, null);
    if ("error" in r) return jsonError(r.error, r.status);

    const formData = await request.formData().catch(() => null);
    if (!formData) return jsonError("Invalid multipart form data", 400);

    const file = formData.get("file");
    if (!(file instanceof File)) {
      return jsonError("Please select a PDF file to upload", 400);
    }

    if (file.size === 0) {
      return jsonError("Uploaded file is empty", 400);
    }
    if (file.size > MAX_RESUME_BYTES) {
      return jsonError("Resume must be 4 MB or smaller", 400);
    }

    const isPdfMime = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdfMime) {
      return jsonError("Only PDF resumes are accepted", 400);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!isPdfBuffer(bytes)) {
      return jsonError("Invalid PDF file content", 400);
    }

    const fileName = sanitizeFileName(file.name);
    const saved = await prisma.studentResume.upsert({
      where: { studentId: r.studentId },
      update: {
        fileName,
        mimeType: "application/pdf",
        size: bytes.byteLength,
        data: Buffer.from(bytes),
      },
      create: {
        studentId: r.studentId,
        fileName,
        mimeType: "application/pdf",
        size: bytes.byteLength,
        data: Buffer.from(bytes),
      },
      select: { fileName: true, mimeType: true, size: true, uploadedAt: true, updatedAt: true },
    });

    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    console.error(error);
    return jsonError("Could not upload resume", 500);
  }
}

export async function DELETE() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonError("Please log in", 401);
    if (user.role !== "STUDENT") return jsonError("Students only", 403);

    const r = await resolveStudentId(user, null);
    if ("error" in r) return jsonError(r.error, r.status);

    const existing = await prisma.studentResume.findUnique({
      where: { studentId: r.studentId },
      select: { id: true },
    });
    if (!existing) return jsonError("No resume uploaded", 404);

    await prisma.studentResume.delete({ where: { studentId: r.studentId } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error(error);
    return jsonError("Could not delete resume", 500);
  }
}

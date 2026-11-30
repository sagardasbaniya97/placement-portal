import { prisma } from "@/lib/prisma";

export async function getPlacementReport() {
  const [students, applications, companies] = await Promise.all([
    prisma.studentProfile.findMany({
      select: { id: true, branch: true, academicVerified: true },
    }),
    prisma.application.findMany({
      include: {
        student: {
          select: {
            id: true,
            name: true,
            enrollmentNo: true,
            branch: true,
            year: true,
            cgpa: true,
            user: { select: { email: true } },
          },
        },
        drive: { include: { company: true } },
      },
      orderBy: { appliedAt: "desc" },
    }),
    prisma.company.count(),
  ]);

  // "Placed" = at least one SELECTED application.
  const placedIds = new Set(
    applications.filter((a) => a.status === "SELECTED").map((a) => a.studentId)
  );

  const byCompany = new Map<
    string,
    { company: string; applications: number; shortlisted: number; selected: number }
  >();
  for (const a of applications) {
    const key = a.drive.company.name;
    const row = byCompany.get(key) ?? { company: key, applications: 0, shortlisted: 0, selected: 0 };
    row.applications++;
    if (a.status === "SHORTLISTED") row.shortlisted++;
    if (a.status === "SELECTED") row.selected++;
    byCompany.set(key, row);
  }

  const byBranch = new Map<string, { branch: string; students: number; placed: number }>();
  for (const s of students) {
    const key = s.branch?.trim() || "Not set";
    const row = byBranch.get(key) ?? { branch: key, students: 0, placed: 0 };
    row.students++;
    if (placedIds.has(s.id)) row.placed++;
    byBranch.set(key, row);
  }

  return {
    totals: {
      students: students.length,
      verifiedStudents: students.filter((s) => s.academicVerified).length,
      placedStudents: placedIds.size,
      placementPercent: students.length === 0 ? 0 : Math.round((placedIds.size / students.length) * 100),
      companies,
      applications: applications.length,
      shortlisted: applications.filter((a) => a.status === "SHORTLISTED").length,
      selected: applications.filter((a) => a.status === "SELECTED").length,
    },
    byCompany: Array.from(byCompany.values()).sort((a, b) => b.selected - a.selected),
    byBranch: Array.from(byBranch.values()).sort((a, b) => b.placed - a.placed),
    applications,
  };
}

// Spreadsheet apps run text starting with = + - @ as a formula. Neutralise it.
function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function applicationsToCsv(report: Awaited<ReturnType<typeof getPlacementReport>>): string {
  const header = [
    "Student",
    "Enrollment No",
    "Email",
    "Branch",
    "Year",
    "CGPA",
    "Company",
    "Job Role",
    "CTC (LPA)",
    "Status",
    "Applied On",
  ];
  const lines = [header.map(csvCell).join(",")];
  for (const a of report.applications) {
    lines.push(
      [
        a.student.name,
        a.student.enrollmentNo,
        a.student.user?.email,
        a.student.branch,
        a.student.year,
        a.student.cgpa,
        a.drive.company.name,
        a.drive.jobRole,
        a.drive.ctcLpa,
        a.status,
        a.appliedAt.toISOString().slice(0, 10),
      ]
        .map(csvCell)
        .join(",")
    );
  }
  return lines.join("\r\n");
}

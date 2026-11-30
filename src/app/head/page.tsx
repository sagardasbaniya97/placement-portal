import Link from "next/link";
import { prisma } from "@/lib/prisma";
import StatCard from "@/app/components/StatCard";

export const dynamic = "force-dynamic";

export default async function HeadDashboard() {
  const [pendingRecruiters, activeRecruiters, pendingDrives, students, companies, selected] =
    await Promise.all([
      prisma.user.count({ where: { role: "RECRUITER", status: "PENDING" } }),
      prisma.user.count({ where: { role: "RECRUITER", status: "ACTIVE" } }),
      prisma.recruitmentDrive.count({ where: { approvalStatus: "PENDING" } }),
      prisma.studentProfile.count(),
      prisma.company.count(),
      prisma.application.findMany({ where: { status: "SELECTED" }, select: { studentId: true }, distinct: ["studentId"] }),
    ]);

  return (
    <div>
      <h1 className="text-2xl font-bold">Placement Head Overview</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Recruiter requests" value={String(pendingRecruiters)} />
        <StatCard label="Drives to approve" value={String(pendingDrives)} />
        <StatCard label="Active recruiters" value={String(activeRecruiters)} />
        <StatCard label="Companies" value={String(companies)} />
        <StatCard label="Students" value={String(students)} />
        <StatCard label="Students placed" value={String(selected.length)} />
      </div>

      <div className="mt-6 flex flex-wrap gap-4 text-sm">
        {pendingRecruiters > 0 && (
          <Link href="/head/recruiters" className="text-blue-600 hover:underline">
            Review {pendingRecruiters} recruiter request(s) →
          </Link>
        )}
        {pendingDrives > 0 && (
          <Link href="/head/drives" className="text-blue-600 hover:underline">
            Review {pendingDrives} drive(s) →
          </Link>
        )}
        <Link href="/head/reports" className="text-blue-600 hover:underline">
          Placement reports →
        </Link>
        <Link href="/admin" className="text-blue-600 hover:underline">
          Placement Cell dashboard →
        </Link>
      </div>
    </div>
  );
}

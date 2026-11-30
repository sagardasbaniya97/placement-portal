import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import StatCard from "@/app/components/StatCard";

export const dynamic = "force-dynamic";

export default async function RecruiterDashboard() {
  const user = await getCurrentUser();
  const profile = user
    ? await prisma.recruiterProfile.findUnique({
        where: { userId: user.id },
        include: { company: true },
      })
    : null;

  if (!profile || !profile.company) {
    return (
      <p className="rounded border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
        Your account is not linked to a company yet. Please contact the Placement Head.
      </p>
    );
  }

  const companyId = profile.company.id;
  const [drives, applications] = await Promise.all([
    prisma.recruitmentDrive.findMany({ where: { companyId }, select: { approvalStatus: true, status: true } }),
    prisma.application.findMany({
      where: { drive: { companyId, approvalStatus: "APPROVED" } },
      select: { status: true },
    }),
  ]);

  const count = (s: string) => applications.filter((a) => a.status === s).length;

  return (
    <div>
      <h1 className="text-2xl font-bold">Welcome, {profile.name}</h1>
      <p className="mt-1 text-sm text-gray-600">
        {profile.company.name}
        {profile.designation ? ` · ${profile.designation}` : ""}
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Live drives" value={String(drives.filter((d) => d.approvalStatus === "APPROVED" && d.status === "open").length)} />
        <StatCard label="Awaiting approval" value={String(drives.filter((d) => d.approvalStatus === "PENDING").length)} />
        <StatCard label="Applicants" value={String(applications.length)} />
        <StatCard label="Shortlisted / Selected" value={`${count("SHORTLISTED")} / ${count("SELECTED")}`} />
      </div>

      <div className="mt-6 flex flex-wrap gap-4 text-sm">
        <Link href="/recruiter/drives" className="text-blue-600 hover:underline">
          Post or manage drives →
        </Link>
        <Link href="/recruiter/applicants" className="text-blue-600 hover:underline">
          Review applicants →
        </Link>
      </div>

      <p className="mt-8 max-w-2xl text-xs text-gray-500">
        New drives are reviewed by the Placement Head before students can see them. Applicant
        readiness is an estimate based on assessments and verified proofs, not a guarantee.
      </p>
    </div>
  );
}

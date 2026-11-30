import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getSkillGapRows } from "@/lib/skillGapData";
import { computeReadiness } from "@/lib/readiness";
import { checkEligibility } from "@/lib/eligibility";
import StatCard from "@/app/components/StatCard";
import ReadinessBar from "@/app/components/ReadinessBar";
import { Badge, ELIGIBILITY_BADGE } from "@/app/components/ui";

export const dynamic = "force-dynamic";

export default async function StudentDashboard() {
  const user = await getCurrentUser();
  if (!user) return null;

  const profile = await prisma.studentProfile.findUnique({ where: { userId: user.id } });

  if (!profile) {
    return (
      <div className="max-w-xl rounded-lg border bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Welcome</h1>
        <p className="mt-2 text-gray-600">Create your profile to see eligible drives and your readiness.</p>
        <Link href="/student/profile" className="mt-4 inline-block rounded bg-blue-600 px-4 py-2 text-white">
          Create profile
        </Link>
      </div>
    );
  }

  const drives = await prisma.recruitmentDrive.findMany({
    where: { status: "open", approvalStatus: "APPROVED" },
    include: { company: true },
    orderBy: { createdAt: "desc" },
  });

  const analysed = await Promise.all(
    drives.map(async (d) => {
      const data = await getSkillGapRows(profile.id, d.id);
      const rows = data ? data.rows : [];
      return { drive: d, eligibility: checkEligibility(profile, d), rows, readiness: computeReadiness(rows) };
    })
  );

  const eligibleCount = analysed.filter((a) => a.eligibility.status === "eligible").length;
  const gapSkills = new Set<string>();
  for (const a of analysed) for (const r of a.rows) if (r.status === "gap") gapSkills.add(r.skillName);

  const scored = analysed.filter((a) => a.readiness.score !== null);
  const best = scored.length
    ? scored.reduce((x, y) => ((y.readiness.score ?? 0) > (x.readiness.score ?? 0) ? y : x))
    : null;

  const where = { studentId: profile.id, status: "pending" };
  const [pendingCount, nextTasks, applicationCount, selectedApps] = await Promise.all([
    prisma.preparationTask.count({ where }),
    prisma.preparationTask.findMany({
      where,
      include: { drive: { include: { company: true } } },
      orderBy: { id: "asc" },
      take: 5,
    }),
    prisma.application.count({ where: { studentId: profile.id } }),
    prisma.application.findMany({
      where: { studentId: profile.id, status: "SELECTED" },
      include: { drive: { include: { company: true } } },
    }),
  ]);

  return (
    <div>
      <h1 className="text-2xl font-bold">Hello, {profile.name}</h1>

      {selectedApps.length > 0 && (
        <p className="mt-3 rounded border border-green-300 bg-green-50 p-3 text-sm text-green-900">
          Selected for:{" "}
          {selectedApps.map((a) => `${a.drive.company.name} (${a.drive.jobRole})`).join(", ")}
        </p>
      )}

      {!profile.academicVerified && (
        <p className="mt-3 rounded border border-yellow-300 bg-yellow-50 p-3 text-sm text-yellow-800">
          Your CGPA and backlogs have not been verified by the placement cell yet. Eligibility will show as pending until then.
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Open drives" value={String(drives.length)} />
        <StatCard label="Eligible for" value={profile.academicVerified ? String(eligibleCount) : "-"} />
        <StatCard label="Applied drives" value={String(applicationCount)} />
        <StatCard label="Skills to improve" value={String(gapSkills.size)} />
        <StatCard label="Pending tasks" value={String(pendingCount)} />
      </div>

      <div className="mt-4">
        {best && best.readiness.score !== null ? (
          <>
            <ReadinessBar score={best.readiness.score} />
            <p className="mt-1 text-xs text-gray-500">
              Best readiness: {best.drive.company.name} - {best.drive.jobRole}. An estimate, not a guarantee of placement.
            </p>
          </>
        ) : (
          <div className="rounded-lg border bg-white p-6 shadow-sm">
            <p className="text-sm text-gray-500">Overall readiness</p>
            <p className="mt-1 font-semibold text-gray-600">Not enough verified evidence yet</p>
            <p className="mt-1 text-sm text-gray-500">
              Add proofs on the Skills page. Your readiness appears once enough skills are verified.
            </p>
          </div>
        )}
      </div>

      <h2 className="mt-8 mb-3 text-lg font-semibold">Open drives</h2>
      {analysed.length === 0 ? (
        <p className="text-gray-500">No open drives right now.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {analysed.slice(0, 5).map((a) => {
            const badge = ELIGIBILITY_BADGE[a.eligibility.status];
            return (
              <Link
                key={a.drive.id}
                href={`/student/companies/${a.drive.id}`}
                className="flex items-center justify-between rounded-lg border bg-white p-4 shadow-sm hover:bg-gray-50"
              >
                <div>
                  <p className="font-semibold">{a.drive.company.name}</p>
                  <p className="text-sm text-gray-500">{a.drive.jobRole}</p>
                </div>
                <Badge tone={badge.tone}>{badge.text}</Badge>
              </Link>
            );
          })}
        </div>
      )}

      <h2 className="mt-8 mb-3 text-lg font-semibold">Next tasks</h2>
      {nextTasks.length === 0 ? (
        <p className="text-gray-500">No pending tasks. Open a company page to generate a plan.</p>
      ) : (
        <ul className="rounded-lg border bg-white text-sm shadow-sm">
          {nextTasks.map((t) => (
            <li key={t.id} className="border-b px-4 py-3 last:border-b-0">
              {t.title}
              <span className="ml-2 text-xs text-gray-500">
                ({t.drive.company.name} - {t.drive.jobRole})
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
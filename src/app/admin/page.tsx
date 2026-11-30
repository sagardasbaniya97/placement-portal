import Link from "next/link";
import StatCard from "@/app/components/StatCard";
import { Badge } from "@/app/components/ui";
import { getAdminStats } from "@/lib/adminStats";

export const dynamic = "force-dynamic";

const BANDS = [
  { key: "strong", label: "Strong" },
  { key: "developing", label: "Developing" },
  { key: "needs_work", label: "Needs work" },
  { key: "insufficient", label: "Insufficient evidence" },
] as const;

export default async function AdminDashboard() {
  const s = await getAdminStats();
  const pairs = Object.values(s.readiness).reduce((a, b) => a + b, 0);

  return (
    <div>
      <h1 className="text-2xl font-bold">Placement Cell Dashboard</h1>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Registered students" value={String(s.totals.students)} />
        <StatCard label="Academics verified" value={`${s.totals.verifiedStudents} of ${s.totals.students}`} />
        <StatCard label="Companies" value={String(s.totals.companies)} />
        <StatCard label="Open drives" value={`${s.totals.openDrives} of ${s.totals.drives}`} />
        <StatCard label="Proofs awaiting review" value={String(s.totals.pendingProofs)} />
        <StatCard label="Applications / Selected" value={`${s.totals.applications} / ${s.totals.selected}`} />
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-sm">
        {s.totals.pendingProofs > 0 && (
          <Link href="/admin/students" className="text-blue-600 hover:underline">
            Review pending proofs in Students →
          </Link>
        )}
        <Link href="/admin/applications" className="text-blue-600 hover:underline">
          Manage applications ({s.totals.shortlisted} shortlisted) →
        </Link>
      </div>

      <h2 className="mt-8 mb-3 text-lg font-semibold">Eligibility by drive</h2>
      {s.perDrive.length === 0 ? (
        <p className="text-gray-500">No drives yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="px-4 py-2">Drive</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Eligible</th>
                <th className="px-4 py-2">Not eligible</th>
                <th className="px-4 py-2">Awaiting verification</th>
              </tr>
            </thead>
            <tbody>
              {s.perDrive.map((d) => (
                <tr key={d.driveId} className="border-t">
                  <td className="px-4 py-2">{d.company} - {d.jobRole}</td>
                  <td className="px-4 py-2">
                    <Badge tone={d.status === "open" ? "green" : "gray"}>{d.status}</Badge>
                  </td>
                  <td className="px-4 py-2">{d.eligible}</td>
                  <td className="px-4 py-2">{d.notEligible}</td>
                  <td className="px-4 py-2">{d.unverified}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="rounded-lg border bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Readiness (student and drive pairs)</h2>
          {pairs === 0 ? (
            <p className="mt-2 text-sm text-gray-500">Add skill requirements to drives to see readiness.</p>
          ) : (
            <div className="mt-3 flex flex-col gap-3">
              {BANDS.map((b) => {
                const n = s.readiness[b.key];
                const pct = Math.round((n / pairs) * 100);
                return (
                  <div key={b.key}>
                    <div className="flex justify-between text-sm">
                      <span>{b.label}</span>
                      <span className="text-gray-500">{n} ({pct}%)</span>
                    </div>
                    <div className="mt-1 h-2 rounded bg-gray-200">
                      <div className="h-2 rounded bg-blue-600" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-lg border bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Most common skill gaps</h2>
          {s.commonGaps.length === 0 ? (
            <p className="mt-2 text-sm text-gray-500">
              No proven gaps yet. Gaps appear once assessments or verified proofs show a level below the requirement.
            </p>
          ) : (
            <ul className="mt-3 text-sm">
              {s.commonGaps.map((g) => (
                <li key={g.skill} className="flex justify-between border-b py-2 last:border-b-0">
                  <span>{g.skill}</span>
                  <span className="text-gray-500">{g.students} student(s)</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm text-gray-600">
            Preparation tasks completed: {s.totals.tasksDone} of {s.totals.tasksTotal}
          </p>
        </div>
      </div>
    </div>
  );
}
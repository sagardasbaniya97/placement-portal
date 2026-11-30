import StatCard from "@/app/components/StatCard";
import { getPlacementReport } from "@/lib/reports";

export const dynamic = "force-dynamic";

export default async function HeadReportsPage() {
  const r = await getPlacementReport();

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Placement Reports</h1>
        <a
          href="/api/head/reports?format=csv"
          className="rounded border bg-white px-4 py-2 text-sm hover:bg-gray-50"
        >
          Download all applications (CSV)
        </a>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Students registered" value={String(r.totals.students)} />
        <StatCard label="Students placed" value={`${r.totals.placedStudents} (${r.totals.placementPercent}%)`} />
        <StatCard label="Applications" value={String(r.totals.applications)} />
        <StatCard label="Shortlisted / Selected" value={`${r.totals.shortlisted} / ${r.totals.selected}`} />
      </div>
      <p className="mt-2 text-xs text-gray-500">
        &quot;Placed&quot; means a student with at least one Selected application.
      </p>

      <h2 className="mt-8 mb-3 text-lg font-semibold">By company</h2>
      {r.byCompany.length === 0 ? (
        <p className="text-gray-500">No applications yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="px-4 py-2">Company</th>
                <th className="px-4 py-2">Applications</th>
                <th className="px-4 py-2">Shortlisted</th>
                <th className="px-4 py-2">Selected</th>
              </tr>
            </thead>
            <tbody>
              {r.byCompany.map((c) => (
                <tr key={c.company} className="border-t">
                  <td className="px-4 py-2">{c.company}</td>
                  <td className="px-4 py-2">{c.applications}</td>
                  <td className="px-4 py-2">{c.shortlisted}</td>
                  <td className="px-4 py-2">{c.selected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="mt-8 mb-3 text-lg font-semibold">By branch</h2>
      {r.byBranch.length === 0 ? (
        <p className="text-gray-500">No students yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="px-4 py-2">Branch</th>
                <th className="px-4 py-2">Students</th>
                <th className="px-4 py-2">Placed</th>
                <th className="px-4 py-2">Placed %</th>
              </tr>
            </thead>
            <tbody>
              {r.byBranch.map((b) => (
                <tr key={b.branch} className="border-t">
                  <td className="px-4 py-2">{b.branch}</td>
                  <td className="px-4 py-2">{b.students}</td>
                  <td className="px-4 py-2">{b.placed}</td>
                  <td className="px-4 py-2">{b.students === 0 ? 0 : Math.round((b.placed / b.students) * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

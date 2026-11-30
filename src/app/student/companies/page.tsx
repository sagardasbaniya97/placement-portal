"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, ELIGIBILITY_BADGE } from "@/app/components/ui";

type Result = {
  driveId: number;
  company: string;
  jobRole: string;
  ctcLpa: number | null;
  location: string | null;
  lastDate: string | null;
  status: string;
  minCgpa: number;
  maxActiveBacklogs: number;
  eligibility: { status: string; reasons: string[] };
};

export default function CompaniesPage() {
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "open" | "eligible">("all");

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/eligibility");
        const data = await response.json();
        if (!response.ok) {
          setError(data.error || "Could not load companies");
          return;
        }
        setResults(data.results);
      } catch {
        setError("Could not reach the server");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (error) {
    return (
      <div>
        <p className="rounded border border-red-200 bg-red-50 px-4 py-3 text-red-700">{error}</p>
        <Link href="/student/profile" className="mt-3 inline-block text-blue-600 hover:underline">
          Go to profile
        </Link>
      </div>
    );
  }

  const filtered = results.filter((r) => {
    if (filter === "open" && r.status !== "open") return false;
    if (filter === "eligible" && r.eligibility.status !== "eligible") return false;
    if (query.trim() !== "") {
      const q = query.trim().toLowerCase();
      return (
        r.company.toLowerCase().includes(q) ||
        r.jobRole.toLowerCase().includes(q) ||
        (r.location ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Companies</h1>
        {results.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company or role..."
              className="rounded border bg-white px-3 py-1.5 text-sm"
            />
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as "all" | "open" | "eligible")}
              className="rounded border bg-white px-3 py-1.5 text-sm"
            >
              <option value="all">All drives</option>
              <option value="open">Open only</option>
              <option value="eligible">Eligible only</option>
            </select>
          </div>
        )}
      </div>

      {results.length === 0 ? (
        <p className="mt-4 text-gray-500">No drives have been added yet.</p>
      ) : filtered.length === 0 ? (
        <p className="mt-4 text-gray-500">No matching drives found.</p>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {filtered.map((r) => {
            const badge = ELIGIBILITY_BADGE[r.eligibility.status];
            return (
              <div key={r.driveId} className="rounded-lg border bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-lg font-semibold">{r.company}</p>
                    <p className="text-sm text-gray-500">{r.jobRole}</p>
                  </div>
                  <Badge tone={r.status === "open" ? "green" : "gray"}>
                    {r.status === "open" ? "Open" : "Closed"}
                  </Badge>
                </div>
                <div className="mt-3 text-sm text-gray-600">
                  <p>Package: {r.ctcLpa !== null ? `${r.ctcLpa} LPA` : "Not announced"}</p>
                  <p>Location: {r.location ?? "Not specified"}</p>
                  <p>Last date: {r.lastDate ? new Date(r.lastDate).toLocaleDateString() : "Not specified"}</p>
                  <p>Requires CGPA {r.minCgpa}+ and at most {r.maxActiveBacklogs} active backlog(s)</p>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <Badge tone={badge.tone}>{badge.text}</Badge>
                  <Link href={`/student/companies/${r.driveId}`} className="text-sm font-medium text-blue-600 hover:underline">
                    View details
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

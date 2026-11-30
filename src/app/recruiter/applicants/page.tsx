"use client";

import { useEffect, useState } from "react";
import { Badge, BAND_TEXT } from "@/app/components/ui";

type ApplicationStatus = "APPLIED" | "SHORTLISTED" | "REJECTED" | "SELECTED";

type Applicant = {
  id: number;
  status: ApplicationStatus;
  appliedAt: string;
  history: { id: number; status: ApplicationStatus; note: string | null; createdAt: string }[];
  student: {
    id: number;
    name: string;
    enrollmentNo: string | null;
    branch: string | null;
    year: number | null;
    cgpa: number | null;
    activeBacklogs: number | null;
    academicVerified: boolean;
    phone: string | null;
    user: { email: string } | null;
    resume: { fileName: string; size: number } | null;
  };
  drive: { id: number; jobRole: string; company: { name: string } };
  readiness: { score: number | null; band: string; message: string } | null;
};

const STATUS_BADGE: Record<ApplicationStatus, { tone: "blue" | "yellow" | "red" | "green"; label: string }> = {
  APPLIED: { tone: "blue", label: "Applied" },
  SHORTLISTED: { tone: "yellow", label: "Shortlisted" },
  REJECTED: { tone: "red", label: "Rejected" },
  SELECTED: { tone: "green", label: "Selected" },
};

export default function RecruiterApplicantsPage() {
  const [items, setItems] = useState<Applicant[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [driveFilter, setDriveFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function fetchAll() {
      try {
        const res = await fetch("/api/recruiter/applicants");
        if (!res.ok) throw new Error("failed");
        const data = await res.json();
        if (!cancelled) {
          setItems(data);
          setLoadError("");
        }
      } catch {
        if (!cancelled) setLoadError("Could not load applicants");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchAll();
    return () => {
      cancelled = true;
    };
  }, []);

  async function updateStatus(a: Applicant, status: ApplicationStatus) {
    setError("");
    setMessage("");
    setBusyId(a.id);
    try {
      const res = await fetch("/api/applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: a.id, status, note: (notes[a.id] ?? "").trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update application");
        return;
      }
      // keep the readiness we already computed; only status and history change
      setItems((prev) =>
        prev.map((x) => (x.id === a.id ? { ...x, status: data.status, history: data.history } : x))
      );
      setNotes((prev) => ({ ...prev, [a.id]: "" }));
      setMessage(`${a.student.name} marked as ${STATUS_BADGE[status].label}`);
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (loadError) return <p className="text-red-600">{loadError}</p>;

  const driveOptions = Array.from(new Map(items.map((i) => [i.drive.id, i.drive])).values());
  const filtered = items.filter((a) => {
    if (driveFilter && String(a.drive.id) !== driveFilter) return false;
    if (statusFilter && a.status !== statusFilter) return false;
    if (search.trim() !== "") {
      const q = search.trim().toLowerCase();
      return (
        a.student.name.toLowerCase().includes(q) ||
        (a.student.enrollmentNo ?? "").toLowerCase().includes(q) ||
        (a.student.branch ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Applicants ({items.length})</h1>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, roll no, branch..."
            className="rounded border bg-white px-3 py-1.5 text-sm"
          />
          <select value={driveFilter} onChange={(e) => setDriveFilter(e.target.value)} className="rounded border bg-white px-3 py-1.5 text-sm">
            <option value="">All drives</option>
            {driveOptions.map((d) => (
              <option key={d.id} value={String(d.id)}>{d.jobRole}</option>
            ))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded border bg-white px-3 py-1.5 text-sm">
            <option value="">All statuses</option>
            <option value="APPLIED">Applied</option>
            <option value="SHORTLISTED">Shortlisted</option>
            <option value="SELECTED">Selected</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {message && <p className="mt-4 rounded border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-700">{message}</p>}

      {items.length === 0 ? (
        <p className="mt-4 text-gray-500">No students have applied to your drives yet.</p>
      ) : filtered.length === 0 ? (
        <p className="mt-4 text-gray-500">No applicants match your filters.</p>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {filtered.map((a) => {
            const badge = STATUS_BADGE[a.status];
            return (
              <div key={a.id} className="rounded-lg border bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold">
                      {a.student.name}{" "}
                      <span className="text-sm font-normal text-gray-500">({a.student.enrollmentNo ?? "-"})</span>
                    </p>
                    <p className="text-sm text-gray-600">Applied for {a.drive.jobRole}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      {a.student.branch ?? "-"}, Year {a.student.year ?? "-"} · CGPA {a.student.cgpa ?? "-"}
                      {a.student.academicVerified ? " (verified)" : " (not verified)"} · Backlogs {a.student.activeBacklogs ?? "-"} ·{" "}
                      {a.student.user?.email ?? "-"}
                      {a.student.phone ? ` · ${a.student.phone}` : ""}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                      <span>Applied: {new Date(a.appliedAt).toLocaleDateString()}</span>
                      {a.student.resume ? (
                        <a href={`/api/resume?studentId=${a.student.id}&download=1`} className="font-medium text-blue-600 hover:underline">
                          Download resume
                        </a>
                      ) : (
                        <span className="text-yellow-700">No resume uploaded</span>
                      )}
                    </div>
                    {a.readiness && (
                      <p className="mt-2 text-xs text-gray-600">
                        <span className="font-medium">Readiness:</span> {BAND_TEXT[a.readiness.band] ?? a.readiness.band}
                        {a.readiness.score !== null ? ` (${a.readiness.score}%)` : ""} — {a.readiness.message}
                      </p>
                    )}
                  </div>
                  <Badge tone={badge.tone}>{badge.label}</Badge>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
                  <input
                    type="text"
                    value={notes[a.id] ?? ""}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [a.id]: e.target.value }))}
                    placeholder="Optional note (e.g. interview round, reason)..."
                    maxLength={300}
                    className="min-w-[220px] flex-1 rounded border px-3 py-1.5 text-sm"
                  />
                  <button onClick={() => updateStatus(a, "SHORTLISTED")} disabled={busyId === a.id || a.status === "SHORTLISTED"} className="rounded bg-yellow-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-yellow-600 disabled:opacity-50">
                    Shortlist
                  </button>
                  <button onClick={() => updateStatus(a, "SELECTED")} disabled={busyId === a.id || a.status === "SELECTED"} className="rounded bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50">
                    Select
                  </button>
                  <button onClick={() => updateStatus(a, "REJECTED")} disabled={busyId === a.id || a.status === "REJECTED"} className="rounded bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50">
                    Reject
                  </button>
                </div>

                {a.history.length > 0 && (
                  <div className="mt-3 text-xs text-gray-500">
                    <span className="font-medium">History: </span>
                    {a.history.map((h, idx) => (
                      <span key={h.id}>
                        {idx > 0 && " → "}
                        {STATUS_BADGE[h.status].label} ({new Date(h.createdAt).toLocaleDateString()}
                        {h.note ? `: ${h.note}` : ""})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

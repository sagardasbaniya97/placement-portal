"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/app/components/ui";

type ApplicationStatus = "APPLIED" | "SHORTLISTED" | "REJECTED" | "SELECTED";

type HistoryItem = {
  id: number;
  status: ApplicationStatus;
  note: string | null;
  createdAt: string;
};

type ApplicationRow = {
  id: number;
  status: ApplicationStatus;
  adminNote: string | null;
  appliedAt: string;
  updatedAt: string;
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
  drive: {
    id: number;
    jobRole: string;
    company: { id: number; name: string };
  };
  history: HistoryItem[];
};

type DriveOption = {
  id: number;
  jobRole: string;
  company: { name: string };
};

const STATUS_BADGE: Record<ApplicationStatus, { tone: "blue" | "yellow" | "red" | "green"; label: string }> = {
  APPLIED: { tone: "blue", label: "Applied" },
  SHORTLISTED: { tone: "yellow", label: "Shortlisted" },
  REJECTED: { tone: "red", label: "Rejected" },
  SELECTED: { tone: "green", label: "Selected" },
};

export default function AdminApplicationsPage() {
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [drives, setDrives] = useState<DriveOption[]>([]);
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
        const [aRes, dRes] = await Promise.all([fetch("/api/applications"), fetch("/api/drives")]);
        if (!aRes.ok || !dRes.ok) throw new Error("failed");
        const [appsData, drivesData] = await Promise.all([aRes.json(), dRes.json()]);
        if (!cancelled) {
          setApplications(appsData);
          setDrives(drivesData);
          setLoadError("");
        }
      } catch {
        if (!cancelled) setLoadError("Could not load applications");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchAll();
    return () => {
      cancelled = true;
    };
  }, []);

  async function updateStatus(app: ApplicationRow, status: ApplicationStatus) {
    setError("");
    setMessage("");
    setBusyId(app.id);
    try {
      const response = await fetch("/api/applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: app.id,
          status,
          note: (notes[app.id] ?? "").trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not update application");
        return;
      }
      setApplications((prev) => prev.map((a) => (a.id === data.id ? data : a)));
      setNotes((prev) => ({ ...prev, [app.id]: "" }));
      setMessage(`${app.student.name} marked as ${STATUS_BADGE[status].label}`);
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (loadError) return <p className="text-red-600">{loadError}</p>;

  const filtered = applications.filter((a) => {
    if (driveFilter && String(a.drive.id) !== driveFilter) return false;
    if (statusFilter && a.status !== statusFilter) return false;
    if (search.trim() !== "") {
      const q = search.trim().toLowerCase();
      return (
        a.student.name.toLowerCase().includes(q) ||
        (a.student.enrollmentNo ?? "").toLowerCase().includes(q) ||
        a.drive.company.name.toLowerCase().includes(q) ||
        a.drive.jobRole.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Applications ({applications.length})</h1>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, roll no, company..."
            className="rounded border bg-white px-3 py-1.5 text-sm"
          />
          <select
            value={driveFilter}
            onChange={(e) => setDriveFilter(e.target.value)}
            className="rounded border bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All drives</option>
            {drives.map((d) => (
              <option key={d.id} value={String(d.id)}>
                {d.company.name} - {d.jobRole}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded border bg-white px-3 py-1.5 text-sm"
          >
            <option value="">All statuses</option>
            <option value="APPLIED">Applied</option>
            <option value="SHORTLISTED">Shortlisted</option>
            <option value="SELECTED">Selected</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-700">
          {message}
        </p>
      )}

      {applications.length === 0 ? (
        <p className="mt-4 text-gray-500">No student applications have been submitted yet.</p>
      ) : filtered.length === 0 ? (
        <p className="mt-4 text-gray-500">No applications match your filters.</p>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {filtered.map((app) => {
            const badge = STATUS_BADGE[app.status];
            return (
              <div key={app.id} className="rounded-lg border bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold">
                      {app.student.name}{" "}
                      <span className="text-sm font-normal text-gray-500">
                        ({app.student.enrollmentNo ?? "-"})
                      </span>
                    </p>
                    <p className="text-sm text-gray-600">
                      Applied for <span className="font-medium">{app.drive.company.name}</span> —{" "}
                      {app.drive.jobRole}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {app.student.branch ?? "-"}, Year {app.student.year ?? "-"} · CGPA:{" "}
                      {app.student.cgpa ?? "-"} · Backlogs: {app.student.activeBacklogs ?? "-"} ·{" "}
                      {app.student.user?.email ?? "-"}
                      {app.student.phone ? ` · ${app.student.phone}` : ""}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                      <span>Applied: {new Date(app.appliedAt).toLocaleDateString()}</span>
                      {app.student.resume ? (
                        <a
                          href={`/api/resume?studentId=${app.student.id}&download=1`}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          Download Resume ({app.student.resume.fileName})
                        </a>
                      ) : (
                        <span className="text-yellow-700">No resume uploaded</span>
                      )}
                    </div>
                  </div>
                  <Badge tone={badge.tone}>{badge.label}</Badge>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
                  <input
                    type="text"
                    value={notes[app.id] ?? ""}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [app.id]: e.target.value }))}
                    placeholder="Optional note (e.g. interview round, reason)..."
                    maxLength={300}
                    className="min-w-[220px] flex-1 rounded border px-3 py-1.5 text-sm"
                  />
                  <button
                    onClick={() => updateStatus(app, "SHORTLISTED")}
                    disabled={busyId === app.id || app.status === "SHORTLISTED"}
                    className="rounded bg-yellow-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-yellow-600 disabled:opacity-50"
                  >
                    Shortlist
                  </button>
                  <button
                    onClick={() => updateStatus(app, "SELECTED")}
                    disabled={busyId === app.id || app.status === "SELECTED"}
                    className="rounded bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    Select
                  </button>
                  <button
                    onClick={() => updateStatus(app, "REJECTED")}
                    disabled={busyId === app.id || app.status === "REJECTED"}
                    className="rounded bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>

                {app.history.length > 0 && (
                  <div className="mt-3 text-xs text-gray-500">
                    <span className="font-medium">History: </span>
                    {app.history.map((h, idx) => (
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

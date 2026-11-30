"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/app/components/ui";

type ApplicationStatus = "APPLIED" | "SHORTLISTED" | "REJECTED" | "SELECTED";

type Application = {
  id: number;
  status: ApplicationStatus;
  adminNote: string | null;
  appliedAt: string;
  updatedAt: string;
  drive: {
    id: number;
    jobRole: string;
    ctcLpa: number | null;
    location: string | null;
    status: string;
    company: { name: string };
  };
  history: { id: number; status: ApplicationStatus; note: string | null; createdAt: string }[];
};

const STATUS_BADGE: Record<ApplicationStatus, { tone: "blue" | "yellow" | "red" | "green"; label: string }> = {
  APPLIED: { tone: "blue", label: "Applied" },
  SHORTLISTED: { tone: "yellow", label: "Shortlisted" },
  REJECTED: { tone: "red", label: "Rejected" },
  SELECTED: { tone: "green", label: "Selected" },
};

export default function StudentApplicationsPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/applications");
        const data = await response.json();
        if (!response.ok) {
          setError(data.error || "Could not load applications");
          return;
        }
        setApplications(data);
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

  const selected = applications.filter((a) => a.status === "SELECTED");

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold">My Applications</h1>

      {selected.length > 0 && (
        <div className="mt-4 rounded-lg border border-green-300 bg-green-50 p-4 text-green-900">
          <p className="font-semibold">Congratulations on your placement selection!</p>
          <p className="mt-1 text-sm">
            Selected for:{" "}
            {selected.map((s) => `${s.drive.company.name} (${s.drive.jobRole})`).join(", ")}
          </p>
        </div>
      )}

      {applications.length === 0 ? (
        <p className="mt-4 text-gray-500">
          You have not applied to any recruitment drives yet.{" "}
          <Link href="/student/companies" className="text-blue-600 hover:underline">
            Browse open drives
          </Link>
        </p>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {applications.map((app) => {
            const badge = STATUS_BADGE[app.status];
            return (
              <div key={app.id} className="rounded-lg border bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-lg font-semibold">{app.drive.company.name}</p>
                    <p className="text-sm text-gray-600">{app.drive.jobRole}</p>
                    <p className="mt-1 text-xs text-gray-500">
                      {app.drive.ctcLpa !== null ? `${app.drive.ctcLpa} LPA` : "Package TBA"} ·{" "}
                      {app.drive.location ?? "Location TBA"} · Applied{" "}
                      {new Date(app.appliedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge tone={badge.tone}>{badge.label}</Badge>
                </div>

                {app.adminNote && (
                  <p className="mt-3 rounded bg-gray-50 px-3 py-2 text-xs text-gray-700">
                    Placement Cell note: {app.adminNote}
                  </p>
                )}

                {app.history.length > 0 && (
                  <div className="mt-3 text-xs text-gray-500">
                    <span className="font-medium">Timeline: </span>
                    {app.history.map((h, idx) => (
                      <span key={h.id}>
                        {idx > 0 && " → "}
                        {STATUS_BADGE[h.status].label} ({new Date(h.createdAt).toLocaleDateString()})
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-3">
                  <Link
                    href={`/student/companies/${app.drive.id}`}
                    className="text-sm font-medium text-blue-600 hover:underline"
                  >
                    View drive details →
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

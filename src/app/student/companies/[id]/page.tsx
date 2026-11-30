"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import ReadinessBar from "@/app/components/ReadinessBar";
import { Badge, BAND_TEXT, ELIGIBILITY_BADGE, GAP_BADGE } from "@/app/components/ui";
import { levelLabel } from "@/lib/levels";
import { isPastDeadline } from "@/lib/driveFields";

type Row = {
  skillId: number;
  skillName: string;
  requiredLevel: number;
  latestScore: number | null;
  provenLevel: number | null;
  evidence: "assessment" | "proof" | null;
  claimedLevel: number | null;
  status: string;
};
type ApplicationInfo = {
  id: number;
  status: "APPLIED" | "SHORTLISTED" | "REJECTED" | "SELECTED";
  adminNote: string | null;
  appliedAt: string;
  history: { id: number; status: string; note: string | null; createdAt: string }[];
};

type Detail = {
  drive: {
    id: number;
    company: string;
    jobRole: string;
    details: string | null;
    ctcLpa: number | null;
    location: string | null;
    lastDate: string | null;
    status: string;
    minCgpa: number;
    maxActiveBacklogs: number;
  };
  eligibility: { status: string; reasons: string[] };
  rows: Row[];
  readiness: { score: number | null; band: string; message: string };
  application: ApplicationInfo | null;
};
type Task = { id: number; title: string; status: string; completedAt: string | null };

export default function DriveDetailPage() {
  const params = useParams<{ id: string }>();
  const driveId = params.id;

  const [detail, setDetail] = useState<Detail | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [generating, setGenerating] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [applying, setApplying] = useState(false);


  useEffect(() => {
  let cancelled = false;

  async function fetchDriveDetails() {
    try {
      const [d, t] = await Promise.all([
        fetch(`/api/skill-gap?driveId=${driveId}`),
        fetch(`/api/tasks?driveId=${driveId}`),
      ]);

      const dData = await d.json();

      if (!d.ok) {
        if (!cancelled) {
          setError(dData.error || "Could not load this drive");
        }
        return;
      }

      const tasksData = t.ok ? await t.json() : [];

      if (!cancelled) {
        setDetail(dData);
        setTasks(tasksData);
        setError("");
      }
    } catch {
      if (!cancelled) {
        setError("Could not reach the server");
      }
    } finally {
      if (!cancelled) {
        setLoading(false);
      }
    }
  }

  fetchDriveDetails();

  return () => {
    cancelled = true;
  };
}, [driveId]);

  async function applyToDrive() {
    setError("");
    setMessage("");
    setApplying(true);
    try {
      const response = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ driveId: Number(driveId) }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not submit application");
        return;
      }
      setDetail((prev) => (prev ? { ...prev, application: data } : prev));
      setMessage("Application submitted successfully!");
    } catch {
      setError("Could not reach the server");
    } finally {
      setApplying(false);
    }
  }

  async function generatePlan() {
    setError("");
    setMessage("");
    setGenerating(true);
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ driveId: Number(driveId) }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Something went wrong");
        return;
      }
      setTasks(data);
      setMessage(
        data.length === 0
          ? "Plan refreshed — no preparation tasks needed."
          : "Preparation plan updated."
      );
    } catch {
      setError("Could not reach the server");
    } finally {
      setGenerating(false);
    }
  }

  async function toggleTask(task: Task) {
    setError("");
    setMessage("");
    setTogglingId(task.id);
    try {
      const response = await fetch("/api/tasks", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: task.id, status: task.status === "done" ? "pending" : "done" }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Something went wrong");
        return;
      }
      setTasks((prev) => prev.map((t) => (t.id === data.id ? data : t)));
    } catch {
      setError("Could not reach the server");
    } finally {
      setTogglingId(null);
    }
  }

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (!detail) {
    return (
      <div>
        <p className="rounded border border-red-200 bg-red-50 px-4 py-3 text-red-700">{error || "Drive not found"}</p>
        <div className="mt-3 flex gap-4">
          <Link href="/student/companies" className="text-blue-600 hover:underline">Back to companies</Link>
          <Link href="/student/profile" className="text-blue-600 hover:underline">Go to profile</Link>
        </div>
      </div>
    );
  }

  const { drive, eligibility, rows, readiness, application } = detail;
  const eBadge = ELIGIBILITY_BADGE[eligibility.status];
  const done = tasks.filter((t) => t.status === "done").length;
  const deadlinePassed = isPastDeadline(drive.lastDate);

  const APP_BADGE: Record<ApplicationInfo["status"], { tone: "blue" | "yellow" | "red" | "green"; text: string }> = {
    APPLIED: { tone: "blue", text: "Applied" },
    SHORTLISTED: { tone: "yellow", text: "Shortlisted" },
    REJECTED: { tone: "red", text: "Rejected" },
    SELECTED: { tone: "green", text: "Selected" },
  };

  return (
    <div className="max-w-4xl">
      <Link href="/student/companies" className="text-sm text-blue-600">← Back to companies</Link>

      <div className="mt-3 rounded-lg border bg-white p-6 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold">{drive.company}</h1>
            <p className="text-gray-500">{drive.jobRole}</p>
          </div>
          <Badge tone={drive.status === "open" ? "green" : "gray"}>
            {drive.status === "open" ? "Open" : "Closed"}
          </Badge>
        </div>
        <div className="mt-3 text-sm text-gray-600">
          <p>Package: {drive.ctcLpa !== null ? `${drive.ctcLpa} LPA` : "Not announced"}</p>
          <p>Location: {drive.location ?? "Not specified"}</p>
          <p>Last date: {drive.lastDate ? new Date(drive.lastDate).toLocaleDateString() : "Not specified"}</p>
          {drive.details && <p className="mt-2">{drive.details}</p>}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          {application ? (
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone={APP_BADGE[application.status].tone}>
                Application: {APP_BADGE[application.status].text}
              </Badge>
              <span className="text-xs text-gray-500">
                Applied on {new Date(application.appliedAt).toLocaleDateString()}
              </span>
              {application.adminNote && (
                <span className="text-xs text-gray-600">Note: {application.adminNote}</span>
              )}
              <Link href="/student/applications" className="text-xs font-medium text-blue-600 hover:underline">
                View all applications →
              </Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={applyToDrive}
                disabled={applying || drive.status !== "open" || deadlinePassed || eligibility.status !== "eligible"}
                className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {applying ? "Applying..." : "Apply for this drive"}
              </button>
              {drive.status !== "open" ? (
                <span className="text-xs text-gray-500">This drive is closed.</span>
              ) : deadlinePassed ? (
                <span className="text-xs text-gray-500">The application deadline has passed.</span>
              ) : eligibility.status !== "eligible" ? (
                <span className="text-xs text-gray-500">
                  Only eligible students with verified academics can apply.
                </span>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {error && <p role="alert" className="mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {message && <p className="mt-4 rounded border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-700">{message}</p>}

      <div className="mt-6 rounded-lg border bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">1. Am I eligible?</h2>
          <Badge tone={eBadge.tone}>{eBadge.text}</Badge>
        </div>
        <p className="mt-2 text-sm text-gray-600">
          Requires CGPA {drive.minCgpa}+ and at most {drive.maxActiveBacklogs} active backlog(s).
        </p>
        {eligibility.reasons.length > 0 && (
          <ul className="mt-2 list-disc pl-5 text-sm text-red-600">
            {eligibility.reasons.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6">
        <h2 className="mb-2 font-semibold">2. How ready am I?</h2>
        {readiness.score !== null ? (
          <ReadinessBar score={readiness.score} />
        ) : (
          <div className="rounded-lg border bg-white p-6 shadow-sm">
            <p className="font-semibold text-gray-600">Insufficient evidence</p>
          </div>
        )}
        <p className="mt-2 text-sm text-gray-700">
          <span className="font-semibold">{BAND_TEXT[readiness.band]}.</span> {readiness.message}
        </p>
      </div>

      <div className="mt-6">
        <h2 className="mb-2 font-semibold">3. Which skills do I need to improve?</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-gray-500">The placement cell has not added skill requirements for this drive yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-4 py-2">Skill</th>
                  <th className="px-4 py-2">Required</th>
                  <th className="px-4 py-2">Current (verified)</th>
                  <th className="px-4 py-2">Claimed</th>
                  <th className="px-4 py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const b = GAP_BADGE[r.status];
                  return (
                    <tr key={r.skillId} className="border-t">
                      <td className="px-4 py-2 font-medium">{r.skillName}</td>
                      <td className="px-4 py-2">{levelLabel(r.requiredLevel)}</td>
                      <td className="px-4 py-2">
                        {r.provenLevel !== null
                          ? `${levelLabel(r.provenLevel)} (${r.evidence === "assessment" ? `assessment ${r.latestScore}` : "verified proof"})`
                          : "No verified evidence"}
                      </td>
                      <td className="px-4 py-2">{r.claimedLevel !== null ? levelLabel(r.claimedLevel) : "-"}</td>
                      <td className="px-4 py-2"><Badge tone={b.tone}>{b.text}</Badge></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">4. What should I do?</h2>
          <button
            onClick={generatePlan}
            disabled={generating || rows.length === 0}
            className="rounded bg-blue-600 px-3 py-1 text-sm text-white disabled:opacity-50"
          >
            {generating ? "Generating..." : "Generate / refresh plan"}
          </button>
        </div>
        {tasks.length === 0 ? (
          <p className="text-sm text-gray-500">
            No tasks yet. If every required skill is already met, no tasks are needed.
          </p>
        ) : (
          <>
            <p className="mb-2 text-sm text-gray-600">{done} of {tasks.length} tasks done</p>
            <ul className="flex flex-col gap-2">
              {tasks.map((t) => (
                <li key={t.id} className="flex items-center gap-3 rounded-lg border bg-white p-3 shadow-sm">
                  <input
                    type="checkbox"
                    checked={t.status === "done"}
                    disabled={togglingId === t.id}
                    onChange={() => toggleTask(t)}
                    className="h-4 w-4"
                  />
                  <span className={t.status === "done" ? "text-gray-400 line-through" : ""}>{t.title}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-gray-500">
              Ticking a task does not change your score. Only verified proofs and assessment results do.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
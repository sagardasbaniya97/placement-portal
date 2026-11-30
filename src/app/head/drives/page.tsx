"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/app/components/ui";
import { levelLabel } from "@/lib/levels";

type Drive = {
  id: number;
  jobRole: string;
  minCgpa: number;
  maxActiveBacklogs: number;
  ctcLpa: number | null;
  location: string | null;
  lastDate: string | null;
  details: string | null;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
  reviewNote: string | null;
  createdAt: string;
  company: { name: string };
  requirements: { id: number; requiredLevel: number; skill: { name: string } }[];
  postedBy: { email: string; recruiter: { name: string } | null } | null;
};

const BADGE = {
  PENDING: { tone: "yellow", text: "Awaiting approval" },
  APPROVED: { tone: "green", text: "Approved" },
  REJECTED: { tone: "red", text: "Rejected" },
} as const;

export default function HeadDrivesPage() {
  const [drives, setDrives] = useState<Drive[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const res = await fetch("/api/head/drives");
    if (!res.ok) throw new Error("failed");
    setDrives(await res.json());
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchAll() {
      try {
        const res = await fetch("/api/head/drives");
        if (!res.ok) throw new Error("failed");
        const data = await res.json();
        if (!cancelled) {
          setDrives(data);
          setLoadError("");
        }
      } catch {
        if (!cancelled) setLoadError("Could not load drives");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchAll();
    return () => {
      cancelled = true;
    };
  }, []);

  async function decide(d: Drive, decision: "APPROVED" | "REJECTED") {
    setError("");
    setMessage("");
    setBusyId(d.id);
    try {
      const res = await fetch("/api/head/drives", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ driveId: d.id, decision, note: (notes[d.id] ?? "").trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save decision");
        return;
      }
      setNotes((p) => ({ ...p, [d.id]: "" }));
      setMessage(`${d.company.name} - ${d.jobRole}: ${decision === "APPROVED" ? "approved" : "rejected"}`);
      await reload();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (loadError) return <p className="text-red-600">{loadError}</p>;

  return (
    <div>
      <h1 className="text-2xl font-bold">Drive Approvals</h1>
      <p className="mt-1 text-sm text-gray-600">
        Drives posted by recruiters stay hidden from students until you approve them.
      </p>

      {error && <p role="alert" className="mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {message && <p className="mt-4 rounded border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-700">{message}</p>}

      {drives.length === 0 ? (
        <p className="mt-6 text-gray-500">No recruiter drives yet.</p>
      ) : (
        <div className="mt-6 flex flex-col gap-4">
          {drives.map((d) => {
            const badge = BADGE[d.approvalStatus];
            return (
              <div key={d.id} className="rounded-lg border bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-semibold">{d.company.name} — {d.jobRole}</p>
                    <p className="text-sm text-gray-600">
                      Min CGPA {d.minCgpa} · Max backlogs {d.maxActiveBacklogs}
                      {d.ctcLpa !== null ? ` · ${d.ctcLpa} LPA` : ""}
                      {d.location ? ` · ${d.location}` : ""}
                      {d.lastDate ? ` · Apply by ${new Date(d.lastDate).toLocaleDateString()}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      Posted by {d.postedBy?.recruiter?.name ?? d.postedBy?.email ?? "unknown"} on{" "}
                      {new Date(d.createdAt).toLocaleDateString()}
                    </p>
                    {d.details && <p className="mt-2 text-sm text-gray-700">{d.details}</p>}
                    {d.requirements.length > 0 && (
                      <p className="mt-2 text-xs text-gray-600">
                        Skills: {d.requirements.map((r) => `${r.skill.name} (${levelLabel(r.requiredLevel)})`).join(", ")}
                      </p>
                    )}
                    {d.reviewNote && <p className="mt-2 text-xs text-gray-500">Review note: {d.reviewNote}</p>}
                  </div>
                  <Badge tone={badge.tone}>{badge.text}</Badge>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
                  <input
                    type="text"
                    value={notes[d.id] ?? ""}
                    onChange={(e) => setNotes((p) => ({ ...p, [d.id]: e.target.value }))}
                    placeholder="Note (required to reject)"
                    maxLength={300}
                    className="min-w-[220px] flex-1 rounded border px-3 py-1.5 text-sm"
                  />
                  <button onClick={() => decide(d, "APPROVED")} disabled={busyId === d.id || d.approvalStatus === "APPROVED"} className="rounded bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50">
                    Approve
                  </button>
                  <button onClick={() => decide(d, "REJECTED")} disabled={busyId === d.id || d.approvalStatus === "REJECTED"} className="rounded bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50">
                    Reject
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

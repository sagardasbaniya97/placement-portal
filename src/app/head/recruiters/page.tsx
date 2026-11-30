"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/app/components/ui";

type Recruiter = {
  id: number;
  name: string;
  email: string;
  designation: string | null;
  phone: string | null;
  companyName: string;
  company: { id: number; name: string } | null;
  status: "ACTIVE" | "PENDING" | "DISABLED";
  reviewNote: string | null;
  requestedAt: string;
};

const STATUS = {
  ACTIVE: { tone: "green", text: "Active" },
  PENDING: { tone: "yellow", text: "Pending approval" },
  DISABLED: { tone: "red", text: "Disabled" },
} as const;

export default function HeadRecruitersPage() {
  const [items, setItems] = useState<Recruiter[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const res = await fetch("/api/head/recruiters");
    if (!res.ok) throw new Error("failed");
    setItems(await res.json());
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchAll() {
      try {
        const res = await fetch("/api/head/recruiters");
        if (!res.ok) throw new Error("failed");
        const data = await res.json();
        if (!cancelled) {
          setItems(data);
          setLoadError("");
        }
      } catch {
        if (!cancelled) setLoadError("Could not load recruiters");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchAll();
    return () => {
      cancelled = true;
    };
  }, []);

  async function act(r: Recruiter, action: "approve" | "reject" | "disable") {
    setError("");
    setMessage("");
    setBusyId(r.id);
    try {
      const res = await fetch("/api/head/recruiters", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recruiterId: r.id, action, note: (notes[r.id] ?? "").trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update recruiter");
        return;
      }
      setNotes((p) => ({ ...p, [r.id]: "" }));
      setMessage(`${r.name}: ${action === "approve" ? "approved" : action === "reject" ? "rejected" : "disabled"}`);
      await reload();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (loadError) return <p className="text-red-600">{loadError}</p>;

  const pending = items.filter((i) => i.status === "PENDING");
  const others = items.filter((i) => i.status !== "PENDING");

  function card(r: Recruiter) {
    const badge = STATUS[r.status];
    return (
      <div key={r.id} className="rounded-lg border bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-lg font-semibold">{r.name}</p>
            <p className="text-sm text-gray-600">
              {r.companyName}
              {r.designation ? ` · ${r.designation}` : ""}
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {r.email}
              {r.phone ? ` · ${r.phone}` : ""} · Requested {new Date(r.requestedAt).toLocaleDateString()}
            </p>
            {r.company && <p className="mt-1 text-xs text-gray-500">Linked company: {r.company.name}</p>}
            {r.reviewNote && <p className="mt-1 text-xs text-gray-500">Note: {r.reviewNote}</p>}
          </div>
          <Badge tone={badge.tone}>{badge.text}</Badge>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
          <input
            type="text"
            value={notes[r.id] ?? ""}
            onChange={(e) => setNotes((p) => ({ ...p, [r.id]: e.target.value }))}
            placeholder="Note (required to reject or disable)"
            maxLength={300}
            className="min-w-[220px] flex-1 rounded border px-3 py-1.5 text-sm"
          />
          {r.status !== "ACTIVE" && (
            <button onClick={() => act(r, "approve")} disabled={busyId === r.id} className="rounded bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50">
              {r.status === "DISABLED" ? "Re-enable" : "Approve"}
            </button>
          )}
          {r.status === "PENDING" && (
            <button onClick={() => act(r, "reject")} disabled={busyId === r.id} className="rounded bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50">
              Reject
            </button>
          )}
          {r.status === "ACTIVE" && (
            <button onClick={() => act(r, "disable")} disabled={busyId === r.id} className="rounded bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50">
              Disable
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Recruiters</h1>
      <p className="mt-1 text-sm text-gray-600">
        Verify that the company and person are genuine before approving. Approval links the
        recruiter to the company so they can post drives.
      </p>

      {error && <p role="alert" className="mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {message && <p className="mt-4 rounded border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-700">{message}</p>}

      <h2 className="mt-6 mb-3 text-lg font-semibold">Waiting for approval ({pending.length})</h2>
      {pending.length === 0 ? <p className="text-gray-500">No pending requests.</p> : <div className="flex flex-col gap-4">{pending.map(card)}</div>}

      <h2 className="mt-8 mb-3 text-lg font-semibold">All other recruiters ({others.length})</h2>
      {others.length === 0 ? <p className="text-gray-500">None yet.</p> : <div className="flex flex-col gap-4">{others.map(card)}</div>}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/app/components/ui";
import { LEVELS, levelLabel } from "@/lib/levels";

type Requirement = { id: number; requiredLevel: number; skill: { id: number; name: string } };
type Drive = {
  id: number;
  jobRole: string;
  minCgpa: number;
  maxActiveBacklogs: number;
  ctcLpa: number | null;
  location: string | null;
  lastDate: string | null;
  details: string | null;
  status: string;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
  reviewNote: string | null;
  company: { id: number; name: string };
  requirements: Requirement[];
  _count: { applications: number };
};
type Skill = { id: number; name: string };

const APPROVAL_BADGE = {
  PENDING: { tone: "yellow", text: "Awaiting approval" },
  APPROVED: { tone: "green", text: "Approved" },
  REJECTED: { tone: "red", text: "Rejected" },
} as const;

async function readJson(res: Response) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

export default function RecruiterDrivesPage() {
  const [drives, setDrives] = useState<Drive[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [jobRole, setJobRole] = useState("");
  const [ctc, setCtc] = useState("");
  const [location, setLocation] = useState("");
  const [lastDate, setLastDate] = useState("");
  const [minCgpa, setMinCgpa] = useState("");
  const [maxBacklogs, setMaxBacklogs] = useState("");
  const [details, setDetails] = useState("");

  const [reqSkill, setReqSkill] = useState<Record<number, string>>({});
  const [reqLevel, setReqLevel] = useState<Record<number, string>>({});

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [dRes, sRes] = await Promise.all([fetch("/api/recruiter/drives"), fetch("/api/skills")]);
      if (!dRes.ok || !sRes.ok) {
        const d = await readJson(dRes);
        throw new Error(d.error || "failed");
      }
      setDrives(await dRes.json());
      setSkills(await sRes.json());
      setLoadError("");
    } catch (e) {
      setLoadError(e instanceof Error && e.message !== "failed" ? e.message : "Could not load drives");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchAll() {
      try {
        const [dRes, sRes] = await Promise.all([fetch("/api/recruiter/drives"), fetch("/api/skills")]);
        if (!dRes.ok || !sRes.ok) {
          const d = await readJson(dRes.ok ? sRes : dRes);
          throw new Error(d.error || "failed");
        }
        const [drivesData, skillsData] = await Promise.all([dRes.json(), sRes.json()]);
        if (!cancelled) {
          setDrives(drivesData);
          setSkills(skillsData);
          setLoadError("");
        }
      } catch (e) {
        if (!cancelled) {
          setLoadError(e instanceof Error && e.message !== "failed" ? e.message : "Could not load drives");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchAll();
    return () => {
      cancelled = true;
    };
  }, []);

  function resetForm() {
    setEditingId(null);
    setJobRole("");
    setCtc("");
    setLocation("");
    setLastDate("");
    setMinCgpa("");
    setMaxBacklogs("");
    setDetails("");
  }

  function startEdit(d: Drive) {
    setError("");
    setMessage("");
    setEditingId(d.id);
    setJobRole(d.jobRole);
    setCtc(d.ctcLpa !== null ? String(d.ctcLpa) : "");
    setLocation(d.location ?? "");
    setLastDate(d.lastDate ? d.lastDate.slice(0, 10) : "");
    setMinCgpa(String(d.minCgpa));
    setMaxBacklogs(String(d.maxActiveBacklogs));
    setDetails(d.details ?? "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function call(url: string, init: RequestInit, success: string) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const res = await fetch(url, init);
      const data = await readJson(res);
      if (!res.ok) {
        setError(data.error || "Something went wrong");
        return false;
      }
      setMessage(success);
      await load();
      return true;
    } catch {
      setError("Could not reach the server");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (jobRole.trim() === "" || minCgpa.trim() === "" || maxBacklogs.trim() === "") {
      setError("Job role, minimum CGPA and max backlogs are required");
      return;
    }
    const ok = await call(
      "/api/recruiter/drives",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { driveId: editingId } : {}),
          jobRole: jobRole.trim(),
          ctcLpa: ctc.trim(),
          location: location.trim(),
          lastDate: lastDate || null,
          minCgpa: minCgpa.trim(),
          maxActiveBacklogs: maxBacklogs.trim(),
          details: details.trim(),
        }),
      },
      editingId ? "Drive updated and sent for approval" : "Drive submitted. Students see it after the Placement Head approves it."
    );
    if (ok) resetForm();
  }

  function toggleStatus(d: Drive) {
    call(
      "/api/recruiter/drives",
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ driveId: d.id, status: d.status === "open" ? "closed" : "open" }),
      },
      `Drive marked as ${d.status === "open" ? "closed" : "open"}`
    );
  }

  function removeDrive(d: Drive) {
    if (!window.confirm(`Delete "${d.jobRole}"? This cannot be undone.`)) return;
    call(`/api/recruiter/drives?driveId=${d.id}`, { method: "DELETE" }, "Drive deleted");
  }

  function addRequirement(d: Drive) {
    const skillId = reqSkill[d.id];
    if (!skillId) {
      setError("Choose a skill first");
      return;
    }
    call(
      "/api/requirements",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ driveId: d.id, skillId: Number(skillId), requiredLevel: Number(reqLevel[d.id] ?? "2") }),
      },
      "Requirement saved"
    );
  }

  function removeRequirement(id: number) {
    call(`/api/requirements?id=${id}`, { method: "DELETE" }, "Requirement removed");
  }

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (loadError) return <p className="text-red-600">{loadError}</p>;

  const input = "mt-1 w-full rounded border p-2 text-sm";

  return (
    <div>
      <h1 className="text-2xl font-bold">My Drives</h1>

      {error && (
        <p role="alert" className="mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-700">{message}</p>
      )}

      <form onSubmit={handleSubmit} className="mt-6 max-w-3xl rounded-lg border bg-white p-5 shadow-sm">
        <h2 className="font-semibold">{editingId ? "Edit drive" : "Post a new drive"}</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-sm text-gray-600">Job role</label>
            <input value={jobRole} onChange={(e) => setJobRole(e.target.value)} maxLength={100} className={input} required />
          </div>
          <div>
            <label className="block text-sm text-gray-600">Package (LPA, optional)</label>
            <input type="number" step="0.1" min="0" value={ctc} onChange={(e) => setCtc(e.target.value)} className={input} />
          </div>
          <div>
            <label className="block text-sm text-gray-600">Minimum CGPA</label>
            <input type="number" step="0.01" min="0" max="10" value={minCgpa} onChange={(e) => setMinCgpa(e.target.value)} className={input} required />
          </div>
          <div>
            <label className="block text-sm text-gray-600">Max active backlogs</label>
            <input type="number" step="1" min="0" value={maxBacklogs} onChange={(e) => setMaxBacklogs(e.target.value)} className={input} required />
          </div>
          <div>
            <label className="block text-sm text-gray-600">Location (optional)</label>
            <input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={100} className={input} />
          </div>
          <div>
            <label className="block text-sm text-gray-600">Last date to apply (optional)</label>
            <input type="date" value={lastDate} onChange={(e) => setLastDate(e.target.value)} className={input} />
          </div>
        </div>
        <label className="mt-3 block text-sm text-gray-600">Details (optional)</label>
        <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} rows={3} className={input} />
        <div className="mt-4 flex gap-2">
          <button type="submit" disabled={busy} className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
            {editingId ? "Save and resubmit" : "Submit for approval"}
          </button>
          {editingId && (
            <button type="button" onClick={resetForm} className="rounded border px-4 py-2 text-sm hover:bg-gray-50">
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="mt-8 flex flex-col gap-4">
        {drives.length === 0 && <p className="text-gray-500">You have not posted any drives yet.</p>}
        {drives.map((d) => {
          const badge = APPROVAL_BADGE[d.approvalStatus];
          const locked = d._count.applications > 0;
          return (
            <div key={d.id} className="rounded-lg border bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-lg font-semibold">{d.jobRole}</p>
                  <p className="text-sm text-gray-600">
                    Min CGPA {d.minCgpa} · Max backlogs {d.maxActiveBacklogs}
                    {d.ctcLpa !== null ? ` · ${d.ctcLpa} LPA` : ""}
                    {d.location ? ` · ${d.location}` : ""}
                    {d.lastDate ? ` · Apply by ${new Date(d.lastDate).toLocaleDateString()}` : ""}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">{d._count.applications} application(s)</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={badge.tone}>{badge.text}</Badge>
                  {d.approvalStatus === "APPROVED" && (
                    <Badge tone={d.status === "open" ? "green" : "gray"}>{d.status}</Badge>
                  )}
                </div>
              </div>

              {d.approvalStatus === "REJECTED" && d.reviewNote && (
                <p className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  Placement Head note: {d.reviewNote}
                </p>
              )}

              <div className="mt-4 border-t pt-3">
                <p className="text-sm font-medium">Required skills</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {d.requirements.length === 0 && <span className="text-xs text-gray-500">None added yet.</span>}
                  {d.requirements.map((r) => (
                    <span key={r.id} className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs">
                      {r.skill.name} · {levelLabel(r.requiredLevel)}
                      {!locked && (
                        <button
                          onClick={() => removeRequirement(r.id)}
                          disabled={busy}
                          aria-label={`Remove ${r.skill.name}`}
                          className="ml-1 text-gray-500 hover:text-red-600"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                {locked ? (
                  <p className="mt-2 text-xs text-gray-500">Requirements are locked because students have applied.</p>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <select
                      value={reqSkill[d.id] ?? ""}
                      onChange={(e) => setReqSkill((p) => ({ ...p, [d.id]: e.target.value }))}
                      className="rounded border bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="">Choose skill...</option>
                      {skills.map((s) => (
                        <option key={s.id} value={s.id}>{s.name}</option>
                      ))}
                    </select>
                    <select
                      value={reqLevel[d.id] ?? "2"}
                      onChange={(e) => setReqLevel((p) => ({ ...p, [d.id]: e.target.value }))}
                      className="rounded border bg-white px-3 py-1.5 text-sm"
                    >
                      {LEVELS.map((l) => (
                        <option key={l.value} value={l.value}>{l.label}</option>
                      ))}
                    </select>
                    <button onClick={() => addRequirement(d)} disabled={busy} className="rounded border px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50">
                      Add requirement
                    </button>
                  </div>
                )}
                {skills.length === 0 && (
                  <p className="mt-2 text-xs text-gray-500">The Placement Cell has not added any skills yet.</p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
                {d.approvalStatus !== "APPROVED" && (
                  <button onClick={() => startEdit(d)} className="rounded border px-3 py-1.5 text-xs hover:bg-gray-50">
                    Edit
                  </button>
                )}
                {d.approvalStatus === "APPROVED" && (
                  <button onClick={() => toggleStatus(d)} disabled={busy} className="rounded border px-3 py-1.5 text-xs hover:bg-gray-50 disabled:opacity-50">
                    {d.status === "open" ? "Close applications" : "Reopen applications"}
                  </button>
                )}
                {!locked && (
                  <button onClick={() => removeDrive(d)} disabled={busy} className="rounded border border-red-300 px-3 py-1.5 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50">
                    Delete
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

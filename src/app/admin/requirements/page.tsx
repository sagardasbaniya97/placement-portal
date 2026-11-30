"use client";

import { useCallback, useEffect, useState } from "react";
import { LEVELS, levelLabel } from "@/lib/levels";

type Drive = { id: number; jobRole: string; company: { name: string } };
type Skill = {
  id: number;
  name: string;
  _count?: {
    requirements: number;
    studentSkills: number;
    assessments: number;
    proofs: number;
    tasks: number;
  };
};
type Requirement = {
  id: number;
  requiredLevel: number;
  skill: { name: string };
  drive: { id: number; jobRole: string; company: { name: string } };
};

export default function AdminRequirementsPage() {
  const [drives, setDrives] = useState<Drive[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [newSkill, setNewSkill] = useState("");
  const [driveId, setDriveId] = useState("");
  const [skillId, setSkillId] = useState("");
  const [level, setLevel] = useState("2");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const responses = await Promise.all([
        fetch("/api/drives"),
        fetch("/api/skills"),
        fetch("/api/requirements"),
      ]);
      if (responses.some((r) => !r.ok)) throw new Error("failed");
      setDrives(await responses[0].json());
      setSkills(await responses[1].json());
      setRequirements(await responses[2].json());
      setLoadError("");
    } catch {
      setLoadError("Could not load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchAll() {
      try {
        const responses = await Promise.all([
          fetch("/api/drives"),
          fetch("/api/skills"),
          fetch("/api/requirements"),
        ]);
        if (responses.some((r) => !r.ok)) throw new Error("failed");
        const [drivesData, skillsData, reqsData] = await Promise.all(
          responses.map((r) => r.json())
        );
        if (!cancelled) {
          setDrives(drivesData);
          setSkills(skillsData);
          setRequirements(reqsData);
          setLoadError("");
        }
      } catch {
        if (!cancelled) setLoadError("Could not load data");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchAll();
    return () => {
      cancelled = true;
    };
  }, []);

  async function post(url: string, body: object, success: string) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Something went wrong");
        return false;
      }
      setMessage(success);
      await loadAll();
      return true;
    } catch {
      setError("Could not reach the server");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addSkill(e: React.FormEvent) {
    e.preventDefault();
    if (newSkill.trim() === "") {
      setError("Enter a skill name");
      return;
    }
    const ok = await post("/api/skills", { name: newSkill.trim() }, "Skill added");
    if (ok) setNewSkill("");
  }

  async function deleteSkill(skill: Skill) {
    if (!window.confirm(`Delete skill "${skill.name}"?`)) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch(`/api/skills?id=${skill.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not delete skill");
        return;
      }
      setMessage(`Skill "${skill.name}" deleted`);
      await loadAll();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  async function addRequirement(e: React.FormEvent) {
    e.preventDefault();
    if (driveId === "" || skillId === "") {
      setError("Choose a drive and a skill");
      return;
    }
    await post(
      "/api/requirements",
      { driveId: Number(driveId), skillId: Number(skillId), requiredLevel: Number(level) },
      "Requirement saved"
    );
  }

  async function deleteRequirement(req: Requirement) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch(`/api/requirements?id=${req.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not delete requirement");
        return;
      }
      setMessage(`Removed ${req.skill.name} requirement from ${req.drive.company.name}`);
      await loadAll();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  function skillUsageCount(s: Skill) {
    if (!s._count) return 0;
    return (
      s._count.requirements +
      s._count.studentSkills +
      s._count.assessments +
      s._count.proofs +
      s._count.tasks
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Skills and Requirements</h1>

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
      {loadError && (
        <p role="alert" className="mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {loadError}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <form onSubmit={addSkill} className="rounded-lg border bg-white p-6 shadow-sm">
          <h2 className="font-semibold">Add a skill</h2>
          <label className="mt-3 block text-sm text-gray-600">Skill name</label>
          <input
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            maxLength={50}
            className="mt-1 w-full rounded border p-2"
          />
          <button
            type="submit"
            disabled={busy}
            className="mt-4 rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Saving..." : "Add skill"}
          </button>

          <div className="mt-4">
            <p className="text-xs font-medium text-gray-500">Existing skills:</p>
            {skills.length === 0 ? (
              <p className="mt-1 text-xs text-gray-500">None yet</p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {skills.map((s) => {
                  const used = skillUsageCount(s) > 0;
                  return (
                    <span
                      key={s.id}
                      className="inline-flex items-center gap-1.5 rounded-full border bg-gray-50 px-3 py-1 text-xs"
                    >
                      <span>{s.name}</span>
                      {!used && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => deleteSkill(s)}
                          className="text-red-600 hover:text-red-800"
                          title="Delete unused skill"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </form>

        <form onSubmit={addRequirement} className="rounded-lg border bg-white p-6 shadow-sm">
          <h2 className="font-semibold">Set a drive requirement</h2>
          <label className="mt-3 block text-sm text-gray-600">Drive</label>
          <select value={driveId} onChange={(e) => setDriveId(e.target.value)} disabled={loading} className="mt-1 w-full rounded border p-2">
            <option value="">-- Choose --</option>
            {drives.map((d) => (
              <option key={d.id} value={d.id}>{d.company.name} - {d.jobRole}</option>
            ))}
          </select>
          <label className="mt-3 block text-sm text-gray-600">Skill</label>
          <select value={skillId} onChange={(e) => setSkillId(e.target.value)} disabled={loading} className="mt-1 w-full rounded border p-2">
            <option value="">-- Choose --</option>
            {skills.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <label className="mt-3 block text-sm text-gray-600">Required level</label>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="mt-1 w-full rounded border p-2">
            {LEVELS.map((l) => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
          <button
            type="submit"
            disabled={busy}
            className="mt-4 rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Saving..." : "Save requirement"}
          </button>
        </form>
      </div>

      <h2 className="mt-8 mb-3 text-lg font-semibold">All requirements</h2>
      {!loading && requirements.length === 0 ? (
        <p className="text-gray-500">No requirements added yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="px-4 py-2">Company</th>
                <th className="px-4 py-2">Role</th>
                <th className="px-4 py-2">Skill</th>
                <th className="px-4 py-2">Required level</th>
                <th className="px-4 py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {requirements.map((r) => (
                <tr key={r.id} className="border-t">
                  <td className="px-4 py-2">{r.drive.company.name}</td>
                  <td className="px-4 py-2">{r.drive.jobRole}</td>
                  <td className="px-4 py-2">{r.skill.name}</td>
                  <td className="px-4 py-2">{levelLabel(r.requiredLevel)}</td>
                  <td className="px-4 py-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => deleteRequirement(r)}
                      className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

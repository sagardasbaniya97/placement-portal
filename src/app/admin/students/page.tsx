"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/app/components/ui";
import { levelLabel, scoreToLevel } from "@/lib/levels";

type StudentRow = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  branch: string | null;
  year: number | null;
  enrollmentNo: string | null;
  cgpa: number | null;
  activeBacklogs: number | null;
  academicVerified: boolean;
  resume: { fileName: string; size: number; updatedAt: string } | null;
  pendingProofs: number;
  assessmentCount: number;
  applicationCount: number;
  tasksTotal: number;
  tasksDone: number;
};

type Skill = { id: number; name: string };

type Proof = {
  id: number;
  level: number;
  type: string;
  title: string;
  issuer: string | null;
  link: string;
  status: string;
  reviewerNote: string | null;
  skill: { name: string };
};

type Assessment = {
  id: number;
  score: number;
  takenAt: string;
  skill: { name: string };
};

type Claim = {
  id: number;
  selfReportedLevel: number;
  skill: { name: string };
};

type ProgressData = {
  skills: {
    skillId: number;
    skillName: string;
    attempts: { score: number; takenAt: string }[];
    latestScore: number;
    change: number | null;
  }[];
  tasks: { done: number; total: number };
};

type EligibilitySummary = {
  driveId: number;
  company: string;
  jobRole: string;
  eligibility: { status: string };
};

function StudentPanel({
  student,
  skills,
  onChanged,
}: {
  student: StudentRow;
  skills: Skill[];
  onChanged: () => void;
}) {
  const [cgpa, setCgpa] = useState(student.cgpa !== null ? String(student.cgpa) : "");
  const [backlogs, setBacklogs] = useState(
    student.activeBacklogs !== null ? String(student.activeBacklogs) : ""
  );
  const [skillId, setSkillId] = useState("");
  const [score, setScore] = useState("");
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [progress, setProgress] = useState<ProgressData | null>(null);
  const [eligibilityRows, setEligibilityRows] = useState<EligibilitySummary[]>([]);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadDetails = useCallback(async () => {
    try {
      const [p, a, c, prog, elig] = await Promise.all([
        fetch(`/api/proofs?studentId=${student.id}`),
        fetch(`/api/assessments?studentId=${student.id}`),
        fetch(`/api/student-skills?studentId=${student.id}`),
        fetch(`/api/progress?studentId=${student.id}`),
        fetch(`/api/eligibility?studentId=${student.id}`),
      ]);

      if (p.ok) setProofs(await p.json());
      if (a.ok) setAssessments(await a.json());
      if (c.ok) setClaims(await c.json());
      if (prog.ok) setProgress(await prog.json());
      if (elig.ok) {
        const eData = await elig.json();
        setEligibilityRows(eData.results ?? []);
      }
    } catch {
      setError("Could not load details");
    } finally {
      setDetailsLoading(false);
    }
  }, [student.id]);

  useEffect(() => {
    let cancelled = false;

    async function fetchDetails() {
      try {
        const [p, a, c, prog, elig] = await Promise.all([
          fetch(`/api/proofs?studentId=${student.id}`),
          fetch(`/api/assessments?studentId=${student.id}`),
          fetch(`/api/student-skills?studentId=${student.id}`),
          fetch(`/api/progress?studentId=${student.id}`),
          fetch(`/api/eligibility?studentId=${student.id}`),
        ]);

        const [pData, aData, cData, progData, eligData] = await Promise.all([
          p.ok ? p.json() : Promise.resolve(null),
          a.ok ? a.json() : Promise.resolve(null),
          c.ok ? c.json() : Promise.resolve(null),
          prog.ok ? prog.json() : Promise.resolve(null),
          elig.ok ? elig.json() : Promise.resolve(null),
        ]);

        if (!cancelled) {
          if (pData) setProofs(pData);
          if (aData) setAssessments(aData);
          if (cData) setClaims(cData);
          if (progData) setProgress(progData);
          if (eligData) setEligibilityRows(eligData.results ?? []);
        }
      } catch {
        if (!cancelled) setError("Could not load details");
      } finally {
        if (!cancelled) setDetailsLoading(false);
      }
    }

    fetchDetails();
    return () => {
      cancelled = true;
    };
  }, [student.id]);

  async function send(url: string, method: string, body: object, success: string) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Something went wrong");
        return false;
      }
      setMessage(success);
      await loadDetails();
      onChanged();
      return true;
    } catch {
      setError("Could not reach the server");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function saveAcademic(e: React.FormEvent) {
    e.preventDefault();
    if (cgpa.trim() === "" || backlogs.trim() === "") {
      setError("Enter both CGPA and active backlogs");
      return;
    }
    await send(
      "/api/admin/students",
      "PATCH",
      {
        studentId: student.id,
        cgpa: cgpa.trim(),
        activeBacklogs: backlogs.trim(),
      },
      "Academic record saved and verified"
    );
  }

  async function addAssessment(e: React.FormEvent) {
    e.preventDefault();
    if (skillId === "" || score.trim() === "") {
      setError("Choose a skill and enter a score");
      return;
    }
    const ok = await send(
      "/api/assessments",
      "POST",
      {
        studentId: student.id,
        skillId: Number(skillId),
        score: Number(score),
      },
      "Assessment result recorded"
    );
    if (ok) setScore("");
  }

  async function approveProof(proof: Proof) {
    await send(`/api/proofs/${proof.id}`, "PATCH", { status: "verified", note: "" }, "Proof verified");
  }

  async function submitReject(proof: Proof) {
    if (rejectNote.trim() === "") {
      setError("Please enter a rejection reason");
      return;
    }
    const ok = await send(
      `/api/proofs/${proof.id}`,
      "PATCH",
      { status: "rejected", note: rejectNote.trim() },
      "Proof rejected"
    );
    if (ok) {
      setRejectingId(null);
      setRejectNote("");
    }
  }

  const eligibleDrives = eligibilityRows.filter((e) => e.eligibility.status === "eligible");

  return (
    <div className="mt-4 grid gap-4 rounded-lg border bg-gray-50 p-4 lg:grid-cols-2">
      {error && (
        <p role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 lg:col-span-2">
          {error}
        </p>
      )}

      {message && (
        <p className="rounded border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700 lg:col-span-2">
          {message}
        </p>
      )}

      <form onSubmit={saveAcademic} className="rounded border bg-white p-4">
        <h3 className="font-semibold">Academic record</h3>

        <label className="mt-2 block text-sm text-gray-600">CGPA (0 to 10)</label>
        <input
          type="number"
          step="0.01"
          min={0}
          max={10}
          value={cgpa}
          onChange={(e) => setCgpa(e.target.value)}
          className="mt-1 w-full rounded border p-2"
          required
        />

        <label className="mt-2 block text-sm text-gray-600">Active backlogs</label>
        <input
          type="number"
          step={1}
          min={0}
          max={60}
          value={backlogs}
          onChange={(e) => setBacklogs(e.target.value)}
          className="mt-1 w-full rounded border p-2"
          required
        />

        <button
          type="submit"
          disabled={busy}
          className="mt-3 rounded bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? "Saving..." : "Save and verify"}
        </button>
      </form>

      <form onSubmit={addAssessment} className="rounded border bg-white p-4">
        <h3 className="font-semibold">Record assessment result</h3>

        <label className="mt-2 block text-sm text-gray-600">Skill</label>
        <select
          value={skillId}
          onChange={(e) => setSkillId(e.target.value)}
          className="mt-1 w-full rounded border p-2"
        >
          <option value="">-- Choose --</option>
          {skills.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <label className="mt-2 block text-sm text-gray-600">Score (0 to 100)</label>
        <input
          type="number"
          step={1}
          min={0}
          max={100}
          value={score}
          onChange={(e) => setScore(e.target.value)}
          className="mt-1 w-full rounded border p-2"
        />

        <button
          type="submit"
          disabled={busy}
          className="mt-3 rounded bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {busy ? "Saving..." : "Save result"}
        </button>

        {assessments.length > 0 && (
          <ul className="mt-3 text-sm text-gray-700">
            {assessments.slice(0, 5).map((a) => (
              <li key={a.id}>
                {a.skill.name}: {a.score} ({levelLabel(scoreToLevel(a.score))}) ·{" "}
                {new Date(a.takenAt).toLocaleDateString()}
              </li>
            ))}
          </ul>
        )}
      </form>

      <div className="rounded border bg-white p-4">
        <h3 className="font-semibold">Preparation progress &amp; eligibility</h3>
        {detailsLoading ? (
          <p className="mt-2 text-sm text-gray-500">Loading progress...</p>
        ) : (
          <div className="mt-2 space-y-2 text-sm text-gray-700">
            <p>
              Preparation tasks:{" "}
              <span className="font-medium">
                {progress ? `${progress.tasks.done} of ${progress.tasks.total} done` : "0 of 0 done"}
              </span>
            </p>
            <p>
              Eligible drives:{" "}
              <span className="font-medium">
                {student.academicVerified
                  ? `${eligibleDrives.length} of ${eligibilityRows.length}`
                  : "Pending academic verification"}
              </span>
            </p>
            {progress && progress.skills.length > 0 && (
              <div className="pt-1">
                <p className="text-xs font-medium uppercase text-gray-500">Skill score trends</p>
                <ul className="mt-1 space-y-1">
                  {progress.skills.map((sk) => (
                    <li key={sk.skillId} className="flex items-center justify-between text-xs">
                      <span>
                        {sk.skillName}: {sk.attempts.map((a) => a.score).join(" → ")}
                      </span>
                      {sk.change !== null && (
                        <Badge tone={sk.change > 0 ? "green" : sk.change < 0 ? "red" : "gray"}>
                          {sk.change > 0 ? `+${sk.change}` : sk.change}
                        </Badge>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="rounded border bg-white p-4">
        <h3 className="font-semibold">Self-reported skill claims</h3>
        {detailsLoading ? (
          <p className="mt-2 text-sm text-gray-500">Loading claims...</p>
        ) : claims.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">No skill claims submitted.</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm text-gray-700">
            {claims.map((c) => (
              <li key={c.id} className="flex items-center justify-between">
                <span>{c.skill.name}</span>
                <Badge tone="yellow">{levelLabel(c.selfReportedLevel)}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded border bg-white p-4 lg:col-span-2">
        <h3 className="font-semibold">Proofs</h3>

        {detailsLoading ? (
          <p className="mt-2 text-sm text-gray-500">Loading proofs...</p>
        ) : proofs.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">No proofs submitted.</p>
        ) : (
          <ul className="mt-2 text-sm">
            {proofs.map((p) => (
              <li key={p.id} className="border-b py-3 last:border-b-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="font-medium">
                      {p.skill.name} ({levelLabel(p.level)}):
                    </span>{" "}
                    {p.title}
                    <span className="text-gray-500">
                      {" "}· {p.type}
                      {p.issuer ? `, ${p.issuer}` : ""} ·{" "}
                    </span>
                    <a
                      href={p.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      Open link
                    </a>
                  </span>

                  {p.status === "pending" ? (
                    <span className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => approveProof(p)}
                        className="rounded bg-green-600 px-3 py-1 text-xs text-white hover:bg-green-700 disabled:opacity-50"
                      >
                        Approve
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRejectingId(rejectingId === p.id ? null : p.id);
                          setRejectNote("");
                        }}
                        className="rounded bg-red-600 px-3 py-1 text-xs text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </span>
                  ) : (
                    <Badge tone={p.status === "verified" ? "green" : "red"}>{p.status}</Badge>
                  )}
                </div>

                {rejectingId === p.id && p.status === "pending" && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded bg-gray-50 p-2">
                    <input
                      type="text"
                      value={rejectNote}
                      onChange={(e) => setRejectNote(e.target.value)}
                      placeholder="Reason for rejection (visible to student)"
                      maxLength={300}
                      className="flex-1 rounded border bg-white px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => submitReject(p)}
                      className="rounded bg-red-600 px-2.5 py-1 text-xs text-white disabled:opacity-50"
                    >
                      Confirm reject
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectingId(null);
                        setRejectNote("");
                      }}
                      className="rounded border bg-white px-2.5 py-1 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {p.reviewerNote && (
                  <p className="mt-1 text-xs text-gray-500">Note: {p.reviewerNote}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function AdminStudentsPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "verified" | "unverified" | "pending_proofs">("all");

  const load = useCallback(async () => {
    try {
      const [s, k] = await Promise.all([fetch("/api/admin/students"), fetch("/api/skills")]);
      if (!s.ok || !k.ok) throw new Error("failed");
      setStudents(await s.json());
      setSkills(await k.json());
      setError("");
    } catch {
      setError("Could not load students");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchStudents() {
      try {
        const [s, k] = await Promise.all([fetch("/api/admin/students"), fetch("/api/skills")]);
        if (!s.ok || !k.ok) throw new Error("failed");
        const [studentsData, skillsData] = await Promise.all([s.json(), k.json()]);
        if (!cancelled) {
          setStudents(studentsData);
          setSkills(skillsData);
          setError("");
        }
      } catch {
        if (!cancelled) setError("Could not load students");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchStudents();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (error) return <p className="text-red-600">{error}</p>;

  const filtered = students.filter((s) => {
    if (filter === "verified" && !s.academicVerified) return false;
    if (filter === "unverified" && s.academicVerified) return false;
    if (filter === "pending_proofs" && s.pendingProofs === 0) return false;
    if (search.trim() !== "") {
      const q = search.trim().toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        (s.email ?? "").toLowerCase().includes(q) ||
        (s.enrollmentNo ?? "").toLowerCase().includes(q) ||
        (s.branch ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Students ({students.length})</h1>
        {students.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, roll no, branch..."
              className="rounded border bg-white px-3 py-1.5 text-sm"
            />
            <select
              value={filter}
              onChange={(e) =>
                setFilter(e.target.value as "all" | "verified" | "unverified" | "pending_proofs")
              }
              className="rounded border bg-white px-3 py-1.5 text-sm"
            >
              <option value="all">All students</option>
              <option value="verified">Academics verified</option>
              <option value="unverified">Awaiting verification</option>
              <option value="pending_proofs">Pending proofs</option>
            </select>
          </div>
        )}
      </div>

      {students.length === 0 ? (
        <p className="mt-4 text-gray-500">No students have created a profile yet.</p>
      ) : filtered.length === 0 ? (
        <p className="mt-4 text-gray-500">No students match your search/filter.</p>
      ) : (
        <div className="mt-6 flex flex-col gap-3">
          {filtered.map((s) => (
            <div key={s.id} className="rounded-lg border bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{s.name}</p>
                  <p className="text-xs text-gray-500">
                    {s.enrollmentNo ?? "-"} · {s.branch ?? "-"}, year {s.year ?? "-"} ·{" "}
                    {s.email ?? "no account"}
                    {s.phone ? ` · ${s.phone}` : ""}
                  </p>
                  <p className="mt-1 text-sm text-gray-700">
                    CGPA: {s.cgpa ?? "-"} · Backlogs: {s.activeBacklogs ?? "-"} · Tasks:{" "}
                    {s.tasksDone}/{s.tasksTotal} · Assessments: {s.assessmentCount} · Applications:{" "}
                    {s.applicationCount}
                    {s.resume && (
                      <>
                        {" · "}
                        <a
                          href={`/api/resume?studentId=${s.id}&download=1`}
                          className="text-blue-600 hover:underline"
                        >
                          Resume ({s.resume.fileName})
                        </a>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {s.academicVerified ? (
                    <Badge tone="green">Verified</Badge>
                  ) : (
                    <Badge tone="yellow">Not verified</Badge>
                  )}

                  {s.pendingProofs > 0 && (
                    <Badge tone="blue">{s.pendingProofs} proof(s) pending</Badge>
                  )}

                  <button
                    onClick={() => setOpenId(openId === s.id ? null : s.id)}
                    className="rounded border px-3 py-1 text-sm hover:bg-gray-50"
                  >
                    {openId === s.id ? "Close" : "Manage"}
                  </button>
                </div>
              </div>

              {openId === s.id && (
                <StudentPanel student={s} skills={skills} onChanged={load} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/app/components/ui";
import { LEVELS, levelLabel, scoreToLevel } from "@/lib/levels";

type Skill = { id: number; name: string };
type Claim = { id: number; skillId: number; selfReportedLevel: number; skill: { name: string } };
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

function isHttpUrl(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

export default function StudentSkillsPage() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [claimSkill, setClaimSkill] = useState("");
  const [claimLevel, setClaimLevel] = useState("1");
  const [pSkill, setPSkill] = useState("");
  const [pLevel, setPLevel] = useState("1");
  const [pType, setPType] = useState("certificate");
  const [pTitle, setPTitle] = useState("");
  const [pIssuer, setPIssuer] = useState("");
  const [pLink, setPLink] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const responses = await Promise.all([
        fetch("/api/skills"),
        fetch("/api/student-skills"),
        fetch("/api/proofs"),
        fetch("/api/assessments"),
      ]);
      const bad = responses.find((r) => !r.ok);
      if (bad) {
        const d = await bad.json().catch(() => ({}));
        setLoadError(d.error || "Could not load data");
        return;
      }
      const [skillsData, claimsData, proofsData, assessmentsData] = await Promise.all(
        responses.map((r) => r.json())
      );
      setSkills(skillsData);
      setClaims(claimsData);
      setProofs(proofsData);
      setAssessments(assessmentsData);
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
          fetch("/api/skills"),
          fetch("/api/student-skills"),
          fetch("/api/proofs"),
          fetch("/api/assessments"),
        ]);
        const bad = responses.find((r) => !r.ok);
        if (bad) {
          const d = await bad.json().catch(() => ({}));
          if (!cancelled) setLoadError(d.error || "Could not load data");
          return;
        }
        const [skillsData, claimsData, proofsData, assessmentsData] = await Promise.all(
          responses.map((r) => r.json())
        );
        if (!cancelled) {
          setSkills(skillsData);
          setClaims(claimsData);
          setProofs(proofsData);
          setAssessments(assessmentsData);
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

  async function submitClaim(e: React.FormEvent) {
    e.preventDefault();
    if (claimSkill === "") {
      setError("Choose a skill");
      return;
    }
    await post(
      "/api/student-skills",
      { skillId: Number(claimSkill), selfReportedLevel: Number(claimLevel) },
      "Claim saved. It stays unverified until you add proof."
    );
  }

  async function deleteClaim(claim: Claim) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch(`/api/student-skills?id=${claim.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not delete claim");
        return;
      }
      setMessage(`Removed claim for ${claim.skill.name}`);
      await loadAll();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  async function submitProof(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (pSkill === "" || pTitle.trim() === "" || pLink.trim() === "") {
      setError("Skill, title and link are required");
      return;
    }
    if (!isHttpUrl(pLink.trim())) {
      setError("Link must start with http:// or https://");
      return;
    }
    const ok = await post(
      "/api/proofs",
      {
        skillId: Number(pSkill),
        level: Number(pLevel),
        type: pType,
        title: pTitle.trim(),
        issuer: pIssuer.trim(),
        link: pLink.trim(),
      },
      "Proof submitted. The placement cell will review it."
    );
    if (ok) {
      setPTitle("");
      setPIssuer("");
      setPLink("");
    }
  }

  async function deleteProof(proof: Proof) {
    if (!window.confirm(`Delete proof "${proof.title}"?`)) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch(`/api/proofs/${proof.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not delete proof");
        return;
      }
      setMessage(`Proof "${proof.title}" deleted`);
      await loadAll();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (loadError) {
    return (
      <div>
        <p className="rounded border border-red-200 bg-red-50 px-4 py-3 text-red-700">{loadError}</p>
        <Link href="/student/profile" className="mt-3 inline-block text-blue-600 hover:underline">
          Go to profile
        </Link>
      </div>
    );
  }

  const statusBadge = (s: string) =>
    s === "verified" ? (
      <Badge tone="green">Verified</Badge>
    ) : s === "rejected" ? (
      <Badge tone="red">Rejected</Badge>
    ) : (
      <Badge tone="yellow">Pending review</Badge>
    );

  return (
    <div>
      <h1 className="text-2xl font-bold">Skills and Proofs</h1>
      <p className="mt-1 text-sm text-gray-600">
        A claim alone does not count towards your readiness. Verified proofs and assessment results do.
      </p>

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

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <form onSubmit={submitClaim} className="rounded-lg border bg-white p-6 shadow-sm">
          <h2 className="font-semibold">Claim a skill</h2>
          <label className="mt-3 block text-sm text-gray-600">Skill</label>
          <select
            value={claimSkill}
            onChange={(e) => setClaimSkill(e.target.value)}
            className="mt-1 w-full rounded border p-2"
            disabled={skills.length === 0}
          >
            <option value="">-- Choose --</option>
            {skills.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <label className="mt-3 block text-sm text-gray-600">Your level</label>
          <select value={claimLevel} onChange={(e) => setClaimLevel(e.target.value)} className="mt-1 w-full rounded border p-2">
            {LEVELS.map((l) => (
              <option key={l.value} value={l.value}>{l.label}</option>
            ))}
          </select>
          <button
            type="submit"
            disabled={busy || skills.length === 0}
            className="mt-4 rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Saving..." : "Save claim"}
          </button>
          {skills.length === 0 && (
            <p className="mt-2 text-xs text-gray-500">No skills added by placement cell yet.</p>
          )}
        </form>

        <form onSubmit={submitProof} className="rounded-lg border bg-white p-6 shadow-sm">
          <h2 className="font-semibold">Submit proof</h2>
          <label className="mt-3 block text-sm text-gray-600">Skill</label>
          <select
            value={pSkill}
            onChange={(e) => setPSkill(e.target.value)}
            className="mt-1 w-full rounded border p-2"
            disabled={skills.length === 0}
          >
            <option value="">-- Choose --</option>
            {skills.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm text-gray-600">Level shown</label>
              <select value={pLevel} onChange={(e) => setPLevel(e.target.value)} className="mt-1 w-full rounded border p-2">
                {LEVELS.map((l) => (
                  <option key={l.value} value={l.value}>{l.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm text-gray-600">Type</label>
              <select value={pType} onChange={(e) => setPType(e.target.value)} className="mt-1 w-full rounded border p-2">
                <option value="certificate">Certificate</option>
                <option value="project">Project</option>
              </select>
            </div>
          </div>
          <label className="mt-3 block text-sm text-gray-600">Title</label>
          <input
            value={pTitle}
            onChange={(e) => setPTitle(e.target.value)}
            maxLength={150}
            className="mt-1 w-full rounded border p-2"
            required
          />
          <label className="mt-3 block text-sm text-gray-600">Issuer (optional)</label>
          <input
            value={pIssuer}
            onChange={(e) => setPIssuer(e.target.value)}
            maxLength={100}
            className="mt-1 w-full rounded border p-2"
          />
          <label className="mt-3 block text-sm text-gray-600">Link (certificate URL or project repository)</label>
          <input
            type="url"
            value={pLink}
            onChange={(e) => setPLink(e.target.value)}
            placeholder="https://..."
            className="mt-1 w-full rounded border p-2"
            required
          />
          <button
            type="submit"
            disabled={busy || skills.length === 0}
            className="mt-4 rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {busy ? "Submitting..." : "Submit proof"}
          </button>
        </form>
      </div>

      <h2 className="mt-8 mb-3 text-lg font-semibold">My claims</h2>
      {claims.length === 0 ? (
        <p className="text-sm text-gray-500">No claims yet.</p>
      ) : (
        <ul className="rounded-lg border bg-white text-sm shadow-sm">
          {claims.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 last:border-b-0">
              <span>{c.skill.name}: {levelLabel(c.selfReportedLevel)}</span>
              <div className="flex items-center gap-2">
                <Badge tone="yellow">Unverified claim</Badge>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => deleteClaim(c)}
                  className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-8 mb-3 text-lg font-semibold">My proofs</h2>
      {proofs.length === 0 ? (
        <p className="text-sm text-gray-500">No proofs submitted yet.</p>
      ) : (
        <ul className="rounded-lg border bg-white text-sm shadow-sm">
          {proofs.map((p) => (
            <li key={p.id} className="border-b px-4 py-3 last:border-b-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">
                  {p.skill.name} ({levelLabel(p.level)}): {p.title}
                </span>
                <div className="flex items-center gap-2">
                  {statusBadge(p.status)}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => deleteProof(p)}
                    className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                {p.type}{p.issuer ? `, ${p.issuer}` : ""} ·{" "}
                <a href={p.link} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                  Open link
                </a>
              </p>
              {p.status === "rejected" && p.reviewerNote && (
                <p className="mt-1 text-xs text-red-600">Reason: {p.reviewerNote}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-8 mb-3 text-lg font-semibold">Recorded skill assessments</h2>
      {assessments.length === 0 ? (
        <p className="text-sm text-gray-500">No assessment results recorded yet.</p>
      ) : (
        <ul className="rounded-lg border bg-white text-sm shadow-sm">
          {assessments.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 last:border-b-0">
              <span>
                <span className="font-medium">{a.skill.name}</span>: {a.score}/100 ({levelLabel(scoreToLevel(a.score))})
              </span>
              <span className="text-xs text-gray-500">
                {new Date(a.takenAt).toLocaleDateString()}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

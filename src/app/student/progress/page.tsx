"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/app/components/ui";
import { levelLabel, scoreToLevel } from "@/lib/levels";

type SkillProgress = {
  skillId: number;
  skillName: string;
  attempts: { score: number; takenAt: string }[];
  latestScore: number;
  change: number | null;
};
type Progress = { skills: SkillProgress[]; tasks: { done: number; total: number } };

export default function ProgressPage() {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/progress");
        const data = await response.json();
        if (!response.ok) {
          setError(data.error || "Could not load progress");
          return;
        }
        setProgress(data);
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
  if (!progress) return null;

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold">My Progress</h1>

      <div className="mt-6 rounded-lg border bg-white p-5 shadow-sm">
        <p className="text-sm text-gray-500">Preparation tasks completed</p>
        <p className="mt-1 text-2xl font-bold">{progress.tasks.done} of {progress.tasks.total}</p>
      </div>

      <h2 className="mt-8 mb-3 text-lg font-semibold">Assessment history</h2>
      {progress.skills.length === 0 ? (
        <p className="text-gray-500">
          No assessment results yet. The placement cell records them after each test.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {progress.skills.map((s) => (
            <div key={s.skillId} className="rounded-lg border bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="font-semibold">{s.skillName}</p>
                {s.change === null ? (
                  <Badge tone="gray">Only one attempt</Badge>
                ) : s.change > 0 ? (
                  <Badge tone="green">Improved +{s.change}</Badge>
                ) : s.change < 0 ? (
                  <Badge tone="red">Dropped {s.change}</Badge>
                ) : (
                  <Badge tone="gray">No change</Badge>
                )}
              </div>
              <p className="mt-2 text-sm text-gray-600">
                Scores over time: {s.attempts.map((a) => a.score).join(" → ")}
              </p>
              <p className="mt-1 text-sm text-gray-600">
                Current level: {levelLabel(scoreToLevel(s.latestScore))}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
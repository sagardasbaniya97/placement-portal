"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Task = {
  id: number;
  driveId: number;
  title: string;
  status: string;
  completedAt: string | null;
  drive: { jobRole: string; company: { name: string } };
};

export default function PlannerPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [filter, setFilter] = useState<"all" | "pending" | "done">("all");

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch("/api/tasks");
        const data = await response.json();
        if (!response.ok) {
          setError(data.error || "Could not load tasks");
          return;
        }
        setTasks(data);
      } catch {
        setError("Could not reach the server");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function toggleTask(task: Task) {
    setError("");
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
      setTasks((prev) => prev.map((t) => (t.id === data.id ? { ...t, ...data } : t)));
    } catch {
      setError("Could not reach the server");
    } finally {
      setTogglingId(null);
    }
  }

  if (loading) return <p className="text-gray-500">Loading...</p>;

  const filteredTasks = tasks.filter((t) => (filter === "all" ? true : t.status === filter));
  const groups = new Map<number, Task[]>();
  for (const t of filteredTasks) groups.set(t.driveId, [...(groups.get(t.driveId) ?? []), t]);

  return (
    <div className="max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Preparation Planner</h1>
        {tasks.length > 0 && (
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as "all" | "pending" | "done")}
            className="rounded border bg-white px-3 py-1.5 text-sm"
          >
            <option value="all">All tasks ({tasks.length})</option>
            <option value="pending">Pending ({tasks.filter((t) => t.status === "pending").length})</option>
            <option value="done">Completed ({tasks.filter((t) => t.status === "done").length})</option>
          </select>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {tasks.length === 0 ? (
        <p className="mt-4 text-gray-500">
          No tasks yet. Open a company page and click Generate plan.{" "}
          <Link href="/student/companies" className="text-blue-600 hover:underline">Go to companies</Link>
        </p>
      ) : groups.size === 0 ? (
        <p className="mt-4 text-gray-500">No tasks match the selected filter.</p>
      ) : (
        <div className="mt-6 flex flex-col gap-6">
          {Array.from(groups.entries()).map(([driveId, list]) => {
            const done = list.filter((t) => t.status === "done").length;
            return (
              <div key={driveId} className="rounded-lg border bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/student/companies/${driveId}`} className="font-semibold text-blue-600 hover:underline">
                    {list[0].drive.company.name} - {list[0].drive.jobRole}
                  </Link>
                  <span className="text-sm text-gray-500">{done} of {list.length} done</span>
                </div>
                <ul className="mt-3 flex flex-col gap-2">
                  {list.map((t) => (
                    <li key={t.id} className="flex items-center gap-3">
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
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

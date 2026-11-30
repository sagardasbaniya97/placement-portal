import type { SkillGapRow } from "@/lib/skillGap";

export type PlannedTask = { skillId: number | null; title: string };

const PRACTICE_TASKS: Record<string, string> = {
  DSA: "Solve 10 DSA practice problems",
  React: "Build a small React project",
  SQL: "Write 10 SQL queries on a sample database",
  Java: "Build a small Java program using OOP concepts",
};

export function planTasks(rows: SkillGapRow[]): PlannedTask[] {
  const tasks: PlannedTask[] = [];

  for (const r of rows) {
    if (r.status === "gap") {
      tasks.push({ skillId: r.skillId, title: `Revise ${r.skillName} fundamentals` });
      tasks.push({
        skillId: r.skillId,
        title:
          PRACTICE_TASKS[r.skillName] ??
          `Practice ${r.skillName} with a small exercise`,
      });
      tasks.push({
        skillId: r.skillId,
        title: `Retake the ${r.skillName} assessment with the placement cell`,
      });
    } else if (r.status === "unverified" || r.status === "no_evidence") {
      tasks.push({
        skillId: r.skillId,
        title: `Add a certificate or project link as proof for ${r.skillName}`,
      });
    }
    // "pending_review" and "met": nothing to do
  }

  if (rows.some((r) => r.status === "gap")) {
    tasks.push({ skillId: null, title: "Attempt a mock interview" });
  }

  return tasks;
}
export const LEVELS = [
  { value: 1, label: "Beginner" },
  { value: 2, label: "Intermediate" },
  { value: 3, label: "Advanced" },
];

export function levelLabel(value: number): string {
  return LEVELS.find((l) => l.value === value)?.label ?? String(value);
}

// Assessment score (0-100) -> skill level.
// Change these thresholds here and the whole app follows.
export function scoreToLevel(score: number): number {
  if (score >= 70) return 3;
  if (score >= 40) return 2;
  return 1;
}
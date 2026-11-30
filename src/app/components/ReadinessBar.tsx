export default function ReadinessBar({ score }: { score: number }) {
  return (
    <div className="rounded-lg border bg-white p-6 shadow-sm">
      <p className="text-sm text-gray-500">Overall Readiness</p>
      <div className="mt-3 h-4 w-full rounded-full bg-gray-200">
        <div
          className="h-4 rounded-full bg-blue-600"
          style={{ width: `${score}%` }}
        />
      </div>
      <p className="mt-2 text-sm text-gray-600">{score}% ready</p>
    </div>
  );
}
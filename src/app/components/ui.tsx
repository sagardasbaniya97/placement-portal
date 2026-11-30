type Tone = "green" | "red" | "yellow" | "gray" | "blue";

const TONES: Record<Tone, string> = {
  green: "bg-green-100 text-green-700",
  red: "bg-red-100 text-red-700",
  yellow: "bg-yellow-100 text-yellow-800",
  gray: "bg-gray-100 text-gray-600",
  blue: "bg-blue-100 text-blue-700",
};

export function Badge({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export const GAP_BADGE: Record<string, { text: string; tone: Tone }> = {
  met: { text: "Met", tone: "green" },
  gap: { text: "Needs improvement", tone: "red" },
  pending_review: { text: "Proof pending review", tone: "blue" },
  unverified: { text: "Unverified (claim only)", tone: "yellow" },
  no_evidence: { text: "Insufficient evidence", tone: "gray" },
};

export const ELIGIBILITY_BADGE: Record<string, { text: string; tone: Tone }> = {
  eligible: { text: "Eligible", tone: "green" },
  not_eligible: { text: "Not eligible", tone: "red" },
  unverified: { text: "Verification pending", tone: "yellow" },
};

export const BAND_TEXT: Record<string, string> = {
  strong: "Strong",
  developing: "Developing",
  needs_work: "Needs work",
  insufficient: "Insufficient evidence",
};
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor } from "@/lib/roles";
import { COLLEGE_NAME, PORTAL_NAME } from "@/lib/config";

export const dynamic = "force-dynamic";

const FEATURES = [
  { title: "Check eligibility", text: "See which company drives you qualify for, with clear reasons." },
  { title: "Know your readiness", text: "An explainable score based on verified skills, not guesses." },
  { title: "Close skill gaps", text: "Get a preparation plan for exactly the skills you are missing." },
];

export default async function LandingPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-slate-900 px-6 py-4 text-white">
        <p className="text-lg font-bold">{PORTAL_NAME}</p>
        <p className="text-xs text-slate-400">{COLLEGE_NAME}</p>
      </header>

      <section className="mx-auto max-w-4xl px-6 py-14 text-center">
        <h1 className="text-3xl font-bold md:text-4xl">
          Evidence-based placement readiness
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-gray-600">
          Know whether you are eligible, how prepared you really are, and exactly what to
          improve before the next recruitment drive.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href="/login" className="rounded bg-blue-600 px-6 py-3 text-white hover:bg-blue-700">
            Student Login
          </Link>
          <Link
            href="/register"
            className="rounded border border-blue-600 bg-white px-6 py-3 text-blue-600 hover:bg-blue-50"
          >
            Create Account
          </Link>
          <Link
            href="/login?as=admin"
            className="rounded border border-slate-300 bg-white px-6 py-3 hover:bg-gray-100"
          >
            Placement Cell Login
          </Link>
        </div>

        <div className="mx-auto mt-10 grid max-w-3xl gap-4 text-left sm:grid-cols-2">
          <div className="rounded-lg border bg-white p-5 shadow-sm">
            <h2 className="font-semibold">For recruiters</h2>
            <p className="mt-2 text-sm text-gray-600">
              Post drives for your company, set the skills you need and review applicants with
              their verified readiness.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-sm">
              <Link href="/login?as=recruiter" className="rounded bg-slate-900 px-4 py-2 text-white hover:bg-slate-700">
                Recruiter Login
              </Link>
              <Link href="/register/recruiter" className="rounded border px-4 py-2 hover:bg-gray-50">
                Register as Recruiter
              </Link>
            </div>
          </div>
          <div className="rounded-lg border bg-white p-5 shadow-sm">
            <h2 className="font-semibold">For the Placement Head</h2>
            <p className="mt-2 text-sm text-gray-600">
              Approve recruiters and drives, manage the placement team and track placement
              statistics.
            </p>
            <div className="mt-4 text-sm">
              <Link href="/login?as=head" className="rounded bg-slate-900 px-4 py-2 text-white hover:bg-slate-700">
                Placement Head Login
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-4xl gap-4 px-6 pb-14 md:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-lg border bg-white p-5 shadow-sm">
            <h2 className="font-semibold">{f.title}</h2>
            <p className="mt-2 text-sm text-gray-600">{f.text}</p>
          </div>
        ))}
      </section>

      <footer className="border-t bg-white px-6 py-4 text-center text-xs text-gray-500">
        A readiness score is an estimate based on available evidence. It is not a guarantee of placement.
      </footer>
    </div>
  );
}
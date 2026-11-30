"use client";

import Link from "next/link";
import { useState } from "react";
import { PORTAL_NAME } from "@/lib/config";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RecruiterRegisterForm() {
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [designation, setDesignation] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim().toLowerCase();
    if (name.trim() === "" || companyName.trim() === "") {
      setError("Your name and company name are required");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError("Enter a valid work email address");
      return;
    }
    if (password.length < 8 || password.length > 72) {
      setError("Password must be 8 to 72 characters");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/register-recruiter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          companyName: companyName.trim(),
          designation: designation.trim(),
          phone: phone.trim(),
          email: trimmedEmail,
          password,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not submit your request");
        return;
      }
      setDone(true);
    } catch {
      setError("Could not reach the server");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
        <div className="w-full max-w-sm rounded-lg border bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold">Request received</h1>
          <p className="mt-3 text-sm text-gray-600">
            Thank you. The Placement Head will review your request. You will be able to log in
            once your account is approved.
          </p>
          <Link href="/login?as=recruiter" className="mt-5 block text-center text-sm font-medium text-blue-600 hover:underline">
            Go to recruiter login
          </Link>
        </div>
      </div>
    );
  }

  const input = "mt-1 w-full rounded border p-2";
  const label = "mt-4 block text-sm text-gray-600";

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-sm rounded-lg border bg-white p-6 shadow-sm">
        <form onSubmit={handleSubmit}>
          <h1 className="text-xl font-bold">{PORTAL_NAME}</h1>
          <p className="mt-1 text-sm text-gray-500">Request a recruiter account</p>

          <label htmlFor="rr-name" className="mt-6 block text-sm text-gray-600">Your name</label>
          <input id="rr-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className={input} required />

          <label htmlFor="rr-company" className={label}>Company</label>
          <input id="rr-company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} maxLength={100} className={input} required />

          <label htmlFor="rr-designation" className={label}>Designation (optional)</label>
          <input id="rr-designation" value={designation} onChange={(e) => setDesignation(e.target.value)} maxLength={100} className={input} />

          <label htmlFor="rr-phone" className={label}>Phone (optional)</label>
          <input id="rr-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} className={input} />

          <label htmlFor="rr-email" className={label}>Work email</label>
          <input id="rr-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} required />

          <label htmlFor="rr-password" className={label}>Password</label>
          <input id="rr-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} maxLength={72} className={input} required />
          <p className="mt-1 text-xs text-gray-500">Minimum 8 characters</p>

          <label htmlFor="rr-confirm" className={label}>Confirm password</label>
          <input id="rr-confirm" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} minLength={8} maxLength={72} className={input} required />

          {error && (
            <p role="alert" className="mt-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 w-full rounded bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? "Submitting..." : "Request account"}
          </button>
          <p className="mt-2 text-xs text-gray-500">
            Accounts are activated after the Placement Head verifies your company.
          </p>
        </form>

        <p className="mt-4 text-center text-sm text-gray-600">
          Already approved?{" "}
          <Link href="/login?as=recruiter" className="font-medium text-blue-600 hover:underline">
            Log in
          </Link>
        </p>
        <Link href="/" className="mt-3 block text-center text-sm text-gray-500 hover:underline">
          Back to home
        </Link>
      </div>
    </div>
  );
}

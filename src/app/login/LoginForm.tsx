"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PORTAL_NAME } from "@/lib/config";
import { homePathFor, type Role } from "@/lib/roles";

export type LoginMode = "student" | "admin" | "recruiter" | "head";

const MODE_TITLE: Record<LoginMode, string> = {
  student: "Student login",
  admin: "Placement Cell login",
  recruiter: "Recruiter login",
  head: "Placement Head login",
};

export default function LoginForm({ mode }: { mode: LoginMode }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (trimmedEmail === "" || password === "") {
      setError("Email and password are required");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Something went wrong");
        return;
      }
      router.push(homePathFor(data.role as Role));
      router.refresh();
    } catch {
      setError("Could not reach the server");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-sm rounded-lg border bg-white p-6 shadow-sm">
        <form onSubmit={handleSubmit}>
          <h1 className="text-xl font-bold">{PORTAL_NAME}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {MODE_TITLE[mode]}
          </p>

          <label htmlFor="login-email" className="mt-6 block text-sm text-gray-600">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded border p-2"
            required
          />

          <label htmlFor="login-password" className="mt-4 block text-sm text-gray-600">
            Password
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded border p-2"
            required
          />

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
            {submitting ? "Logging in..." : "Log in"}
          </button>
        </form>

        {mode === "student" && (
          <p className="mt-4 text-center text-sm text-gray-600">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="font-medium text-blue-600 hover:underline">
              Create Account
            </Link>
          </p>
        )}
        {mode === "recruiter" && (
          <p className="mt-4 text-center text-sm text-gray-600">
            New recruiter?{" "}
            <Link href="/register/recruiter" className="font-medium text-blue-600 hover:underline">
              Request an account
            </Link>
          </p>
        )}

        <Link href="/" className="mt-3 block text-center text-sm text-gray-500 hover:underline">
          Back to home
        </Link>
      </div>
    </div>
  );
}

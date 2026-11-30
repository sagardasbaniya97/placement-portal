"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/app/components/ui";
import { ROLE_LABEL, type Role } from "@/lib/roles";

type Staff = {
  id: number;
  email: string;
  role: Role;
  status: "ACTIVE" | "PENDING" | "DISABLED";
  createdAt: string;
};

export default function HeadStaffPage() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADMIN" | "PLACEMENT_HEAD">("ADMIN");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const res = await fetch("/api/head/staff");
    if (!res.ok) throw new Error("failed");
    setStaff(await res.json());
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchAll() {
      try {
        const res = await fetch("/api/head/staff");
        if (!res.ok) throw new Error("failed");
        const data = await res.json();
        if (!cancelled) {
          setStaff(data);
          setLoadError("");
        }
      } catch {
        if (!cancelled) setLoadError("Could not load staff");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchAll();
    return () => {
      cancelled = true;
    };
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (password.length < 12) {
      setError("Use a password of at least 12 characters");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/head/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create account");
        return;
      }
      setEmail("");
      setPassword("");
      setMessage(`Created ${ROLE_LABEL[data.role as Role]} account for ${data.email}`);
      await reload();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(s: Staff, status: "ACTIVE" | "DISABLED") {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const res = await fetch("/api/head/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: s.id, status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update account");
        return;
      }
      setMessage(`${s.email} is now ${status === "ACTIVE" ? "active" : "disabled"}`);
      await reload();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (loadError) return <p className="text-red-600">{loadError}</p>;

  return (
    <div>
      <h1 className="text-2xl font-bold">Staff Accounts</h1>

      {error && <p role="alert" className="mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
      {message && <p className="mt-4 rounded border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-700">{message}</p>}

      <form onSubmit={create} className="mt-6 max-w-xl rounded-lg border bg-white p-5 shadow-sm">
        <h2 className="font-semibold">Add a staff account</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="staff-email" className="block text-sm text-gray-600">Email</label>
            <input id="staff-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded border p-2 text-sm" required />
          </div>
          <div>
            <label htmlFor="staff-password" className="block text-sm text-gray-600">Temporary password</label>
            <input id="staff-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={12} maxLength={72} className="mt-1 w-full rounded border p-2 text-sm" required />
            <p className="mt-1 text-xs text-gray-500">At least 12 characters. Share it securely.</p>
          </div>
          <div>
            <label htmlFor="staff-role" className="block text-sm text-gray-600">Role</label>
            <select id="staff-role" value={role} onChange={(e) => setRole(e.target.value as "ADMIN" | "PLACEMENT_HEAD")} className="mt-1 w-full rounded border bg-white p-2 text-sm">
              <option value="ADMIN">Placement Cell (coordinator)</option>
              <option value="PLACEMENT_HEAD">Placement Head</option>
            </select>
          </div>
        </div>
        <button type="submit" disabled={busy} className="mt-4 rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">
          Create account
        </button>
      </form>

      <div className="mt-8 overflow-x-auto rounded-lg border bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-gray-600">
            <tr>
              <th className="px-4 py-2">Email</th>
              <th className="px-4 py-2">Role</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Created</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {staff.map((s) => (
              <tr key={s.id} className="border-t">
                <td className="px-4 py-2">{s.email}</td>
                <td className="px-4 py-2">{ROLE_LABEL[s.role]}</td>
                <td className="px-4 py-2">
                  <Badge tone={s.status === "ACTIVE" ? "green" : "red"}>{s.status === "ACTIVE" ? "Active" : "Disabled"}</Badge>
                </td>
                <td className="px-4 py-2">{new Date(s.createdAt).toLocaleDateString()}</td>
                <td className="px-4 py-2 text-right">
                  {s.status === "ACTIVE" ? (
                    <button onClick={() => setStatus(s, "DISABLED")} disabled={busy} className="rounded border px-3 py-1 text-xs hover:bg-gray-50 disabled:opacity-50">
                      Disable
                    </button>
                  ) : (
                    <button onClick={() => setStatus(s, "ACTIVE")} disabled={busy} className="rounded border px-3 py-1 text-xs hover:bg-gray-50 disabled:opacity-50">
                      Enable
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

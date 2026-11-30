"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/app/components/ui";

type Drive = {
  id: number;
  jobRole: string;
  minCgpa: number;
  maxActiveBacklogs: number;
  ctcLpa: number | null;
  location: string | null;
  lastDate: string | null;
  details: string | null;
  status: string;
  approvalStatus?: "PENDING" | "APPROVED" | "REJECTED";
  company: { id: number; name: string };
};

type Company = {
  id: number;
  name: string;
  _count: { drives: number };
};

export default function AdminDrivesPage() {
  const [drives, setDrives] = useState<Drive[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // New drive form
  const [editingId, setEditingId] = useState<number | null>(null);
  const [companyName, setCompanyName] = useState("");
  const [jobRole, setJobRole] = useState("");
  const [ctc, setCtc] = useState("");
  const [location, setLocation] = useState("");
  const [lastDate, setLastDate] = useState("");
  const [minCgpa, setMinCgpa] = useState("");
  const [maxBacklogs, setMaxBacklogs] = useState("");
  const [details, setDetails] = useState("");

  // Company management
  const [newCompanyName, setNewCompanyName] = useState("");
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [dRes, cRes] = await Promise.all([fetch("/api/drives"), fetch("/api/companies")]);
      if (!dRes.ok || !cRes.ok) throw new Error("failed");
      setDrives(await dRes.json());
      setCompanies(await cRes.json());
      setLoadError("");
    } catch {
      setLoadError("Could not load drives and companies");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchAll() {
      try {
        const [dRes, cRes] = await Promise.all([fetch("/api/drives"), fetch("/api/companies")]);
        if (!dRes.ok || !cRes.ok) throw new Error("failed");
        const [drivesData, companiesData] = await Promise.all([dRes.json(), cRes.json()]);
        if (!cancelled) {
          setDrives(drivesData);
          setCompanies(companiesData);
          setLoadError("");
        }
      } catch {
        if (!cancelled) setLoadError("Could not load drives and companies");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchAll();
    return () => {
      cancelled = true;
    };
  }, []);

  function resetDriveForm() {
    setEditingId(null);
    setCompanyName("");
    setJobRole("");
    setCtc("");
    setLocation("");
    setLastDate("");
    setMinCgpa("");
    setMaxBacklogs("");
    setDetails("");
  }

  function startEdit(d: Drive) {
    setError("");
    setMessage("");
    setEditingId(d.id);
    setCompanyName(d.company.name);
    setJobRole(d.jobRole);
    setCtc(d.ctcLpa !== null ? String(d.ctcLpa) : "");
    setLocation(d.location ?? "");
    setLastDate(d.lastDate ? d.lastDate.slice(0, 10) : "");
    setMinCgpa(String(d.minCgpa));
    setMaxBacklogs(String(d.maxActiveBacklogs));
    setDetails(d.details ?? "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (
      companyName.trim() === "" ||
      jobRole.trim() === "" ||
      minCgpa.trim() === "" ||
      maxBacklogs.trim() === ""
    ) {
      setError("Company, role, minimum CGPA and max backlogs are required");
      return;
    }

    setBusy(true);
    try {
      const response = await fetch("/api/drives", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { driveId: editingId } : {}),
          companyName: companyName.trim(),
          jobRole: jobRole.trim(),
          ctcLpa: ctc.trim(),
          location: location.trim(),
          lastDate,
          minCgpa: Number(minCgpa),
          maxActiveBacklogs: Number(maxBacklogs),
          details: details.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Something went wrong");
        return;
      }
      setMessage(
        editingId
          ? `Drive updated: ${data.company.name} - ${data.jobRole}`
          : `Drive added: ${data.company.name} - ${data.jobRole}`
      );
      resetDriveForm();
      await load();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(d: Drive) {
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch("/api/drives", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ driveId: d.id, status: d.status === "open" ? "closed" : "open" }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Something went wrong");
        return;
      }
      setMessage(`Drive marked as ${data.status}`);
      await load();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  async function deleteDrive(d: Drive) {
    if (!window.confirm(`Delete drive "${d.company.name} - ${d.jobRole}"? This also removes its requirements and student tasks.`)) {
      return;
    }
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch(`/api/drives?driveId=${d.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not delete drive");
        return;
      }
      if (editingId === d.id) resetDriveForm();
      setMessage(`Deleted drive ${d.company.name} - ${d.jobRole}`);
      await load();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  async function addCompany(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (newCompanyName.trim() === "") {
      setError("Enter a company name");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCompanyName.trim() }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not add company");
        return;
      }
      setNewCompanyName("");
      setMessage(`Company "${data.name}" added`);
      await load();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  async function saveCompanyRename(company: Company) {
    setError("");
    setMessage("");
    if (renameValue.trim() === "") {
      setError("Company name cannot be empty");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/companies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: company.id, name: renameValue.trim() }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not rename company");
        return;
      }
      setRenamingId(null);
      setRenameValue("");
      setMessage(`Renamed company to "${data.name}"`);
      await load();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  async function deleteCompany(company: Company) {
    if (!window.confirm(`Delete company "${company.name}"?`)) return;
    setError("");
    setMessage("");
    setBusy(true);
    try {
      const response = await fetch(`/api/companies?id=${company.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Could not delete company");
        return;
      }
      setMessage(`Deleted company "${company.name}"`);
      await load();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Companies &amp; Recruitment Drives</h1>

      {error && (
        <p role="alert" className="mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 px-4 py-2 text-sm text-green-700">
          {message}
        </p>
      )}
      {loadError && (
        <p role="alert" className="mt-4 rounded border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {loadError}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-6 grid max-w-3xl gap-3 rounded-lg border bg-white p-6 shadow-sm md:grid-cols-2">
        <h2 className="font-semibold md:col-span-2">
          {editingId ? "Edit recruitment drive" : "Add recruitment drive"}
        </h2>
        <div>
          <label className="block text-sm text-gray-600">Company</label>
          <input
            list="company-options"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="mt-1 w-full rounded border p-2"
            required
          />
          <datalist id="company-options">
            {companies.map((c) => (
              <option key={c.id} value={c.name} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="block text-sm text-gray-600">Job role</label>
          <input value={jobRole} onChange={(e) => setJobRole(e.target.value)} className="mt-1 w-full rounded border p-2" required />
        </div>
        <div>
          <label className="block text-sm text-gray-600">Package (LPA, optional)</label>
          <input type="number" step="0.1" min={0} max={500} value={ctc} onChange={(e) => setCtc(e.target.value)} className="mt-1 w-full rounded border p-2" />
        </div>
        <div>
          <label className="block text-sm text-gray-600">Location (optional)</label>
          <input value={location} onChange={(e) => setLocation(e.target.value)} className="mt-1 w-full rounded border p-2" />
        </div>
        <div>
          <label className="block text-sm text-gray-600">Minimum CGPA</label>
          <input type="number" step="0.01" min={0} max={10} value={minCgpa} onChange={(e) => setMinCgpa(e.target.value)} className="mt-1 w-full rounded border p-2" required />
        </div>
        <div>
          <label className="block text-sm text-gray-600">Max active backlogs allowed</label>
          <input type="number" step={1} min={0} max={60} value={maxBacklogs} onChange={(e) => setMaxBacklogs(e.target.value)} className="mt-1 w-full rounded border p-2" required />
        </div>
        <div>
          <label className="block text-sm text-gray-600">Last date to apply (optional)</label>
          <input type="date" value={lastDate} onChange={(e) => setLastDate(e.target.value)} className="mt-1 w-full rounded border p-2" />
        </div>
        <div className="md:col-span-2">
          <label className="block text-sm text-gray-600">Details (optional)</label>
          <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} className="mt-1 w-full rounded border p-2" />
        </div>
        <div className="flex gap-2 md:col-span-2">
          <button type="submit" disabled={busy} className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50">
            {busy ? "Saving..." : editingId ? "Save changes" : "Add drive"}
          </button>
          {editingId && (
            <button type="button" onClick={resetDriveForm} className="rounded border px-4 py-2 hover:bg-gray-50">
              Cancel edit
            </button>
          )}
        </div>
      </form>

      <h2 className="mt-8 mb-3 text-lg font-semibold">All drives</h2>
      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : drives.length === 0 ? (
        <p className="text-gray-500">No drives added yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                <th className="px-4 py-2">Company</th>
                <th className="px-4 py-2">Role</th>
                <th className="px-4 py-2">Package</th>
                <th className="px-4 py-2">Location</th>
                <th className="px-4 py-2">Last date</th>
                <th className="px-4 py-2">Min CGPA</th>
                <th className="px-4 py-2">Max backlogs</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {drives.map((d) => (
                <tr key={d.id} className="border-t">
                  <td className="px-4 py-2 font-medium">{d.company.name}</td>
                  <td className="px-4 py-2">{d.jobRole}</td>
                  <td className="px-4 py-2">{d.ctcLpa !== null ? `${d.ctcLpa} LPA` : "-"}</td>
                  <td className="px-4 py-2">{d.location ?? "-"}</td>
                  <td className="px-4 py-2">{d.lastDate ? new Date(d.lastDate).toLocaleDateString() : "-"}</td>
                  <td className="px-4 py-2">{d.minCgpa}</td>
                  <td className="px-4 py-2">{d.maxActiveBacklogs}</td>
                  <td className="px-4 py-2">
                    <button type="button" disabled={busy} onClick={() => toggleStatus(d)}>
                      <Badge tone={d.status === "open" ? "green" : "gray"}>
                        {d.status === "open" ? "Open (click to close)" : "Closed (click to open)"}
                      </Badge>
                    </button>
                    {d.approvalStatus && d.approvalStatus !== "APPROVED" && (
                      <div className="mt-1">
                        <Badge tone={d.approvalStatus === "PENDING" ? "yellow" : "red"}>
                          {d.approvalStatus === "PENDING" ? "Awaiting Head approval" : "Rejected by Head"}
                        </Badge>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => startEdit(d)}
                        className="rounded border px-2 py-1 text-xs hover:bg-gray-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => deleteDrive(d)}
                        className="rounded border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-10 max-w-3xl rounded-lg border bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold">Manage companies</h2>
        <form onSubmit={addCompany} className="mt-3 flex flex-wrap gap-2">
          <input
            value={newCompanyName}
            onChange={(e) => setNewCompanyName(e.target.value)}
            placeholder="New company name"
            maxLength={100}
            className="flex-1 rounded border p-2 text-sm"
          />
          <button
            type="submit"
            disabled={busy}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Add company
          </button>
        </form>

        {companies.length === 0 ? (
          <p className="mt-4 text-sm text-gray-500">No companies yet.</p>
        ) : (
          <ul className="mt-4 divide-y text-sm">
            {companies.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                {renamingId === c.id ? (
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <input
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      maxLength={100}
                      className="flex-1 rounded border px-2 py-1 text-sm"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => saveCompanyRename(c)}
                      className="rounded bg-blue-600 px-3 py-1 text-xs text-white"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(null);
                        setRenameValue("");
                      }}
                      className="rounded border px-3 py-1 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <>
                    <span>
                      <span className="font-medium">{c.name}</span>{" "}
                      <span className="text-xs text-gray-500">({c._count.drives} drive(s))</span>
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRenamingId(c.id);
                          setRenameValue(c.name);
                        }}
                        className="rounded border px-2.5 py-1 text-xs hover:bg-gray-50"
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        disabled={busy || c._count.drives > 0}
                        title={c._count.drives > 0 ? "Delete drives first" : "Delete company"}
                        onClick={() => deleteCompany(c)}
                        className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50 disabled:opacity-40"
                      >
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { COLLEGE_NAME, PORTAL_NAME } from "@/lib/config";
import { ROLE_LABEL, type Role } from "@/lib/roles";

type MenuItem = { href: string; label: string };
type MenuGroup = { heading?: string; items: MenuItem[] };

const ADMIN_ITEMS: MenuItem[] = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/students", label: "Students" },
  { href: "/admin/drives", label: "Drives" },
  { href: "/admin/requirements", label: "Skills and Requirements" },
  { href: "/admin/applications", label: "Applications" },
];

const MENUS: Record<Role, MenuGroup[]> = {
  STUDENT: [
    {
      items: [
        { href: "/student", label: "Dashboard" },
        { href: "/student/profile", label: "My Profile" },
        { href: "/student/skills", label: "Skills and Proofs" },
        { href: "/student/companies", label: "Companies" },
        { href: "/student/applications", label: "My Applications" },
        { href: "/student/planner", label: "Preparation Planner" },
        { href: "/student/progress", label: "My Progress" },
      ],
    },
  ],
  ADMIN: [{ items: ADMIN_ITEMS }],
  RECRUITER: [
    {
      items: [
        { href: "/recruiter", label: "Dashboard" },
        { href: "/recruiter/drives", label: "My Drives" },
        { href: "/recruiter/applicants", label: "Applicants" },
      ],
    },
  ],
  PLACEMENT_HEAD: [
    {
      heading: "Placement Head",
      items: [
        { href: "/head", label: "Overview" },
        { href: "/head/recruiters", label: "Recruiters" },
        { href: "/head/drives", label: "Drive Approvals" },
        { href: "/head/staff", label: "Staff Accounts" },
        { href: "/head/reports", label: "Reports" },
      ],
    },
    {
      heading: "Placement Cell tools",
      items: ADMIN_ITEMS.map((i) =>
        i.href === "/admin" ? { ...i, label: "Cell Dashboard" } : i
      ),
    },
  ],
};

const ROOT_PATHS = ["/student", "/admin", "/head", "/recruiter"];

export default function PortalShell({
  role,
  email,
  children,
}: {
  role: Role;
  email: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  function isActive(href: string) {
    return ROOT_PATHS.includes(href) ? pathname === href : pathname.startsWith(href);
  }

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
      router.refresh();
      setLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 md:flex">
      <aside
        className={`${open ? "block" : "hidden"} w-full bg-slate-900 p-4 text-white md:block md:min-h-screen md:w-64`}
      >
        <h2 className="text-lg font-bold">{PORTAL_NAME}</h2>
        <p className="text-xs text-slate-400">{COLLEGE_NAME}</p>
        <p className="mt-3 inline-block rounded bg-slate-700 px-2 py-0.5 text-xs">
          {ROLE_LABEL[role]}
        </p>
        <nav className="mt-6 flex flex-col gap-1">
          {MENUS[role].map((group, gi) => (
            <div key={group.heading ?? gi} className={gi > 0 ? "mt-4 flex flex-col gap-1" : "flex flex-col gap-1"}>
              {group.heading && (
                <p className="px-3 pb-1 text-xs uppercase tracking-wide text-slate-400">
                  {group.heading}
                </p>
              )}
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`rounded px-3 py-2 text-sm hover:bg-slate-700 ${
                    isActive(item.href) ? "bg-slate-700 font-semibold" : ""
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex-1">
        <header className="flex items-center justify-between border-b bg-white px-4 py-3 md:px-8">
          <button
            onClick={() => setOpen(!open)}
            className="rounded border px-3 py-1 text-sm md:hidden"
          >
            Menu
          </button>
          <div className="ml-auto flex items-center gap-3 text-sm text-gray-600">
            <span className="hidden sm:inline">{email}</span>
            <button
              onClick={logout}
              disabled={loggingOut}
              className="rounded border px-3 py-1 hover:bg-gray-50 disabled:opacity-50"
            >
              {loggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
        </header>
        <main className="p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
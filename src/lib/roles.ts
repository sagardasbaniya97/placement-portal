// Safe to import from both server and client code (no database access here).
export type Role = "STUDENT" | "ADMIN" | "RECRUITER" | "PLACEMENT_HEAD";

// "Staff" = Placement Cell (ADMIN) and Placement Head. Heads can do everything staff can.
export function isStaff(role: Role): boolean {
  return role === "ADMIN" || role === "PLACEMENT_HEAD";
}

export function isHead(role: Role): boolean {
  return role === "PLACEMENT_HEAD";
}

export function homePathFor(role: Role): string {
  switch (role) {
    case "ADMIN":
      return "/admin";
    case "PLACEMENT_HEAD":
      return "/head";
    case "RECRUITER":
      return "/recruiter";
    default:
      return "/student";
  }
}

export const ROLE_LABEL: Record<Role, string> = {
  STUDENT: "Student",
  ADMIN: "Placement Cell",
  RECRUITER: "Recruiter",
  PLACEMENT_HEAD: "Placement Head",
};

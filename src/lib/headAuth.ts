import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { jsonError } from "@/lib/api";

// Used by every /api/head/* route: only an active Placement Head gets through.
export async function requireHead(): Promise<{ user: CurrentUser } | { error: Response }> {
  const user = await getCurrentUser();
  if (!user) return { error: jsonError("Please log in", 401) };
  if (user.role !== "PLACEMENT_HEAD") {
    return { error: jsonError("Only the Placement Head can do this", 403) };
  }
  return { user };
}

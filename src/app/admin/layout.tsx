import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor, isStaff } from "@/lib/roles";
import PortalShell from "@/app/components/PortalShell";

// Placement Cell staff and the Placement Head can use the cell tools.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?as=admin");
  if (!isStaff(user.role)) redirect(homePathFor(user.role));
  return (
    <PortalShell role={user.role} email={user.email}>
      {children}
    </PortalShell>
  );
}

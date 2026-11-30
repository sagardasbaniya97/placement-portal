import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor } from "@/lib/roles";
import PortalShell from "@/app/components/PortalShell";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "STUDENT") redirect(homePathFor(user.role));
  return (
    <PortalShell role="STUDENT" email={user.email}>
      {children}
    </PortalShell>
  );
}

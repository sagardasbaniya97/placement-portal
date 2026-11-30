import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor } from "@/lib/roles";
import PortalShell from "@/app/components/PortalShell";

export default async function RecruiterLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?as=recruiter");
  if (user.role !== "RECRUITER") redirect(homePathFor(user.role));
  return (
    <PortalShell role="RECRUITER" email={user.email}>
      {children}
    </PortalShell>
  );
}

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor } from "@/lib/roles";
import PortalShell from "@/app/components/PortalShell";

export default async function HeadLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?as=head");
  if (user.role !== "PLACEMENT_HEAD") redirect(homePathFor(user.role));
  return (
    <PortalShell role="PLACEMENT_HEAD" email={user.email}>
      {children}
    </PortalShell>
  );
}

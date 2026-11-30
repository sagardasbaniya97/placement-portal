import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor } from "@/lib/roles";
import RecruiterRegisterForm from "./RecruiterRegisterForm";

export const dynamic = "force-dynamic";

export default async function RecruiterRegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));

  return <RecruiterRegisterForm />;
}

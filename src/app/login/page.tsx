import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { homePathFor } from "@/lib/roles";
import LoginForm, { type LoginMode } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ as?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(homePathFor(user.role));

  const { as } = await searchParams;
  const mode: LoginMode =
    as === "admin" || as === "recruiter" || as === "head" ? as : "student";
  return <LoginForm mode={mode} />;
}
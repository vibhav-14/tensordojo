import type { Metadata } from "next";
import { AuthForm } from "./auth-form";
import { safeRedirect } from "./redirect";
import { Skyline } from "./skyline";

export const metadata: Metadata = { title: "Sign in" };

export default async function AuthPage({ searchParams }: PageProps<"/auth">) {
  const params = await searchParams;
  const mode = params.mode === "signup" ? "signup" : "signin";
  // key: switching modes starts a fresh form instead of carrying errors across.
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <AuthForm key={mode} mode={mode} redirectTo={safeRedirect(params.redirect)} />
      <Skyline />
    </div>
  );
}

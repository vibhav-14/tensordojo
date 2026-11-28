import type { Metadata } from "next";
import { AuthForm } from "./auth-form";
import { safeRedirect } from "./redirect";

export const metadata: Metadata = { title: "Sign in" };

export default async function AuthPage({ searchParams }: PageProps<"/auth">) {
  const params = await searchParams;
  const mode = params.mode === "signup" ? "signup" : "signin";
  // key: switching modes starts a fresh form instead of carrying errors across.
  return <AuthForm key={mode} mode={mode} redirectTo={safeRedirect(params.redirect)} />;
}

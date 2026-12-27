import type { Metadata } from "next";
import { AuthPanel } from "./auth-panel";
import { Skyline } from "./skyline";

export const metadata: Metadata = { title: "Sign in" };

export default function AuthPage() {
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <AuthPanel />
      <Skyline />
    </div>
  );
}

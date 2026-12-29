import type { Metadata } from "next";
import { Settings } from "@/components/profile/settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-10 sm:px-6">
      <Settings />
    </div>
  );
}

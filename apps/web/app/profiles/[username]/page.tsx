import type { Metadata } from "next";
import { Profile } from "@/components/profile/profile";

export const metadata: Metadata = {
  title: "Profile",
  description: "A TensorDojo learner's solved problems and activity.",
};

export const dynamicParams = false;

/**
 * One page for every profile, since people join between two builds of the site. Every address
 * under /profiles is answered with it (lib/hosting.ts), so link to a profile with a plain <a>: a
 * Link would look for a page of its own.
 */
export const generateStaticParams = () => [{ username: "_" }];

export default function ProfilePage() {
  return <Profile />;
}

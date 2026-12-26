import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ProfileNotFound() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-4 px-4 py-20 sm:px-6">
      <p className="font-mono text-sm text-fg-subtle">LookupError: no such user</p>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">We could not find that profile</h1>
      <p className="text-fg-muted">
        Usernames are lowercase, so check the spelling. People appear here only once they have
        chosen a username.
      </p>
      <div className="flex gap-2">
        <Button asChild>
          <Link href="/leaderboard">See the leaderboard</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/problems">Browse problems</Link>
        </Button>
      </div>
    </div>
  );
}

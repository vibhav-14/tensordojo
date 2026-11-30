"use client";

import {
  checkUsername,
  MAX_USERNAME_LENGTH,
  MIN_USERNAME_LENGTH,
  normalizeUsername,
} from "@tensordojo/shared";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { SESSION_QUERY_KEY } from "@/lib/session";
import { displayName } from "./format";
import { updateUsername } from "./queries";

const UNREACHABLE_MESSAGE = "We can't reach the server. Check your connection and try again.";

/** The first username rule `raw` breaks, or null. */
function ruleError(raw: string): string | null {
  const checked = checkUsername(raw);
  return checked.ok ? null : checked.message;
}

/**
 * Chooses or changes the signed-in user's username, checking the rules while they type, and
 * says plainly what a username makes public.
 */
export function UsernameForm({
  initialUsername,
  name,
}: {
  initialUsername: string | null;
  /** The display name, shown publicly next to the username. */
  name: string;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const ids = { input: useId(), hint: useId(), error: useId() };
  const [saved, setSaved] = useState(initialUsername);
  const [value, setValue] = useState(initialUsername ?? "");
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const normalized = normalizeUsername(value);
  // Rule errors show as soon as there is something to judge; server errors until the next edit.
  const error = serverError ?? (value.trim() ? ruleError(value) : null);
  const unchanged = normalized === saved;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const broken = ruleError(value);
    if (broken) {
      setServerError(broken);
      return;
    }
    setSubmitting(true);
    try {
      const { username } = await updateUsername(normalized);
      setSaved(username);
      setValue(username);
      toast({ title: "Username saved", description: `Your profile is at /profiles/${username}.` });
      await queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    } catch (cause) {
      setServerError(
        cause instanceof ApiError && cause.status > 0 ? cause.message : UNREACHABLE_MESSAGE,
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <h2 className="text-base font-semibold text-fg">Username</h2>
        <CardDescription>
          Your username is your public handle: it names your profile page and your place on the
          leaderboard. Once you choose one, anyone can see your display name, the month you joined,
          how many problems you have solved by difficulty, your submission and acceptance counts,
          your streaks and your daily activity. Your email and your code stay private.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="text-sm text-fg-muted">
          Display name:{" "}
          <bdi data-testid="display-name" className="font-medium text-fg">
            {displayName(name, saved ?? "")}
          </bdi>
        </p>
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-3">
          <label htmlFor={ids.input} className="text-sm font-medium text-fg">
            Username
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              id={ids.input}
              name="username"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setServerError(null);
              }}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={MAX_USERNAME_LENGTH + 8}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${ids.hint} ${ids.error}` : ids.hint}
              className="font-mono"
            />
            <Button type="submit" loading={submitting} disabled={unchanged || error !== null}>
              {saved ? "Change username" : "Choose username"}
            </Button>
          </div>
          <p id={ids.hint} className="text-sm text-fg-muted">
            {MIN_USERNAME_LENGTH} to {MAX_USERNAME_LENGTH} characters: letters, numbers and single
            hyphens. You can change it once a day.
          </p>
          <p id={ids.error} role="alert" className="min-h-5 text-sm text-danger">
            {error}
          </p>
        </form>
        {saved ? (
          <p className="text-sm text-fg-muted">
            Your public profile:{" "}
            <Link
              href={`/profiles/${saved}`}
              className="font-mono text-accent underline underline-offset-4 hover:text-accent-hover"
            >
              /profiles/{saved}
            </Link>
          </p>
        ) : (
          <p className="text-sm text-fg-muted">
            Until you choose one, your profile is private and you are not on the leaderboard.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

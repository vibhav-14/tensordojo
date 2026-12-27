"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import { useAfterSignIn, useSession } from "@/lib/session";
import { DEFAULT_REDIRECT } from "./redirect";

export type AuthMode = "signin" | "signup";
type Field = "name" | "email" | "password";
type Values = Record<Field, string>;
type FieldErrors = Partial<Record<Field, string>>;

// Mirrors the API's limits (apps/api/src/auth/auth.ts) so most mistakes never leave the page.
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const MAX_NAME_LENGTH = 80;
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HTTP_TOO_MANY_REQUESTS = 429;
const UNREACHABLE_MESSAGE = "We can't reach the server. Check your connection and try again.";
const FIELD_LABELS: Record<Field, string> = { name: "Name", email: "Email", password: "Password" };

const COPY = {
  signin: {
    title: "Welcome back",
    lead: "Sign in to pick up where you left off.",
    submit: "Sign in",
    switchPrompt: "New to TensorDojo?",
    switchLabel: "Create an account",
  },
  signup: {
    title: "Create your account",
    lead: "Free, and all it takes is an email address. Your solved problems are saved to it.",
    submit: "Create account",
    switchPrompt: "Already have an account?",
    switchLabel: "Sign in",
  },
} as const;

function validate(mode: AuthMode, { name, email, password }: Values): FieldErrors {
  const errors: FieldErrors = {};
  if (mode === "signup") {
    if (!name.trim()) errors.name = "Enter your name.";
    else if (name.length > MAX_NAME_LENGTH)
      errors.name = `Use ${MAX_NAME_LENGTH} characters or fewer.`;
  }
  if (!email.trim()) errors.email = "Enter your email address.";
  else if (!EMAIL_SHAPE.test(email.trim())) {
    errors.email = "Enter an email address like name@example.com.";
  }
  if (!password) errors.password = "Enter your password.";
  else if (mode === "signup" && password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  } else if (password.length > MAX_PASSWORD_LENGTH) {
    errors.password = `Use ${MAX_PASSWORD_LENGTH} characters or fewer.`;
  }
  return errors;
}

interface AuthFailure {
  code?: string | undefined;
  status: number;
}

function describeFailure(mode: AuthMode, { code, status }: AuthFailure): string {
  if (status === HTTP_TOO_MANY_REQUESTS)
    return "Too many attempts. Wait a few seconds, then try again.";
  if (code === "INVALID_EMAIL_OR_PASSWORD")
    return "That email and password do not match an account.";
  if (code?.startsWith("USER_ALREADY_EXISTS")) {
    return "An account with this email already exists. Sign in instead.";
  }
  if (code === "INVALID_EMAIL") return "Enter an email address like name@example.com.";
  return mode === "signup"
    ? "We could not create your account. Please try again."
    : "We could not sign you in. Please try again.";
}

function authHref(mode: AuthMode, redirectTo: string): string {
  const params = new URLSearchParams();
  if (mode === "signup") params.set("mode", "signup");
  if (redirectTo !== DEFAULT_REDIRECT) params.set("redirect", redirectTo);
  const query = params.toString();
  return query ? `/auth?${query}` : "/auth";
}

export function AuthForm({ mode, redirectTo }: { mode: AuthMode; redirectTo: string }) {
  const router = useRouter();
  const afterSignIn = useAfterSignIn();
  const { user } = useSession();
  const copy = COPY[mode];
  const ids = { form: useId(), summary: useId() };
  const fieldId = (field: Field) => `${ids.form}-${field}`;
  const errorId = (field: Field) => `${ids.form}-${field}-error`;

  const [values, setValues] = useState<Values>({ name: "", email: "", password: "" });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Bumped on every failed attempt so the summary takes focus again, even with the same errors.
  const [failedAttempts, setFailedAttempts] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (failedAttempts > 0) summaryRef.current?.focus();
  }, [failedAttempts]);

  // Already signed in (e.g. an old "sign in" link): carry on to where the link was going.
  useEffect(() => {
    if (user) router.replace(redirectTo);
  }, [user, router, redirectTo]);

  const fieldsInError = (Object.keys(fieldErrors) as Field[]).filter((f) => fieldErrors[f]);

  function update(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    // Clear a field's error as soon as it is edited; the summary refreshes on the next submit.
    if (fieldErrors[field]) setFieldErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validate(mode, values);
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) {
      setFailedAttempts((n) => n + 1);
      return;
    }

    setSubmitting(true);
    const email = values.email.trim();
    const request =
      mode === "signup"
        ? authClient.signUp.email({ name: values.name.trim(), email, password: values.password })
        : authClient.signIn.email({ email, password: values.password });
    const failure = await request.then(
      ({ error }) => (error ? describeFailure(mode, error) : null),
      () => UNREACHABLE_MESSAGE, // fetch rejected: offline, DNS, or the API is down
    );
    if (failure) {
      setSubmitting(false);
      setFormError(failure);
      setFailedAttempts((n) => n + 1);
      return;
    }
    await afterSignIn();
    router.replace(redirectTo);
  }

  function inputProps(field: Field) {
    const invalid = Boolean(fieldErrors[field]);
    return {
      id: fieldId(field),
      name: field,
      value: values[field],
      onChange: (e: ChangeEvent<HTMLInputElement>) => update(field, e.target.value),
      "aria-invalid": invalid || undefined,
      "aria-describedby": invalid ? errorId(field) : undefined,
    };
  }

  const fields: Field[] = mode === "signup" ? ["name", "email", "password"] : ["email", "password"];
  const hasSummary = formError !== null || fieldsInError.length > 0;

  return (
    <div className="mx-auto flex w-full max-w-sm flex-col justify-center gap-6 px-4 py-12">
      <div className="flex flex-col gap-3">
        <h1 className="text-4xl leading-none font-extrabold tracking-[-0.03em]">{copy.title}</h1>
        <p className="text-pretty text-fg-muted">{copy.lead}</p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-5">
          {hasSummary ? (
            <div
              ref={summaryRef}
              role="group"
              tabIndex={-1}
              aria-labelledby={ids.summary}
              className="rounded-md border border-danger/60 bg-danger/10 p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <h2 id={ids.summary} className="font-semibold text-fg">
                {formError ?? "Check the highlighted fields"}
              </h2>
              {fieldsInError.length > 0 ? (
                <ul className="mt-1.5 flex flex-col gap-1">
                  {fieldsInError.map((field) => (
                    <li key={field}>
                      <a href={`#${fieldId(field)}`} className="text-fg-muted underline">
                        {fieldErrors[field]}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <form noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
            {fields.map((field) => (
              <div key={field} className="flex flex-col gap-1.5">
                <label htmlFor={fieldId(field)} className="text-sm font-medium">
                  {FIELD_LABELS[field]}
                </label>
                {field === "name" ? (
                  <Input {...inputProps(field)} autoComplete="name" maxLength={MAX_NAME_LENGTH} />
                ) : field === "email" ? (
                  <Input
                    {...inputProps(field)}
                    type="email"
                    autoComplete="email"
                    inputMode="email"
                  />
                ) : (
                  <Input
                    {...inputProps(field)}
                    type="password"
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  />
                )}
                {fieldErrors[field] ? (
                  <p id={errorId(field)} className="text-sm text-danger">
                    {fieldErrors[field]}
                  </p>
                ) : field === "password" && mode === "signup" ? (
                  <p className="text-xs text-fg-subtle">
                    At least {MIN_PASSWORD_LENGTH} characters.
                  </p>
                ) : null}
              </div>
            ))}
            <Button type="submit" loading={submitting} className="mt-1 w-full">
              {copy.submit}
            </Button>
          </form>

          <GoogleSignIn redirectTo={redirectTo} />
        </CardContent>
      </Card>

      <p className="text-center text-sm text-fg-muted">
        {copy.switchPrompt}{" "}
        <Link
          href={authHref(mode === "signup" ? "signin" : "signup", redirectTo)}
          className="font-medium text-accent underline-offset-4 hover:underline"
        >
          {copy.switchLabel}
        </Link>
      </p>
    </div>
  );
}

/** "Continue with Google", shown only when the API has Google credentials configured. */
function GoogleSignIn({ redirectTo }: { redirectTo: string }) {
  const { data } = useQuery({
    queryKey: ["auth-config"],
    queryFn: ({ signal }) => apiFetch<{ google: boolean }>("/api/auth-config", { signal }),
    staleTime: Infinity,
  });
  const [redirecting, setRedirecting] = useState(false);
  if (!data?.google) return null;

  async function continueWithGoogle() {
    setRedirecting(true);
    const origin = window.location.origin;
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: `${origin}${redirectTo}`,
      errorCallbackURL: `${origin}/auth`,
    });
    if (error) setRedirecting(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 text-xs text-fg-subtle" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <Button
        variant="secondary"
        className="w-full"
        loading={redirecting}
        onClick={() => void continueWithGoogle()}
      >
        Continue with Google
      </Button>
    </div>
  );
}

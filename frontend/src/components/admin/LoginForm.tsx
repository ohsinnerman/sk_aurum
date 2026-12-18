"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { useHydrated } from "@/hooks/useHydrated";
import { AdminApiError, adminRequest, errorMessage } from "@/lib/admin/api";
import { Button, Card, TextField } from "./ui";

/** Email + password. Lockout and rate-limit messages come from the API and are shown plainly. No "remember me". */
export function LoginForm({ onSuccess }: { onSuccess?: () => void } = {}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const next: { email?: string; password?: string } = {};
    if (email.trim() === "") next.email = "Enter your email address.";
    if (password === "") next.password = "Enter your password.";
    setFieldErrors(next);
    setError(null);
    if (next.email) return emailRef.current?.focus();
    if (next.password) return passwordRef.current?.focus();

    setBusy(true);
    try {
      await adminRequest("/admin/auth/login", {
        method: "POST",
        body: { email: email.trim(), password },
        skipRefresh: true,
      });
      if (onSuccess) onSuccess();
      else router.replace("/admin");
    } catch (err) {
      if (err instanceof AdminApiError && err.status === 401) {
        setError(err.message || "The email or password is not correct.");
      } else {
        setError(errorMessage(err));
      }
      setPassword("");
      setBusy(false);
    }
  }

  return (
    <Card as="div" className="p-6 sm:p-8">
      <h1 className="font-display text-3xl text-ink-900">Sign in</h1>
      <p className="mt-1 text-sm text-ink-500">
        Use the account created for you by the site owner.
      </p>
      <form
        method="post"
        onSubmit={onSubmit}
        noValidate
        className="mt-6 space-y-5"
        aria-describedby={error ? "login-error" : undefined}
      >
        {error ? (
          <div
            id="login-error"
            role="alert"
            className="rounded-sm border border-l-[3px] border-ink-900/30 border-l-ink-900 bg-paper-100 p-3 text-sm text-ink-900"
          >
            {error}
          </div>
        ) : null}
        <TextField
          ref={emailRef}
          label="Email address"
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          required
        />
        <TextField
          ref={passwordRef}
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldErrors.password}
          required
        />
        <Button
          type="submit"
          variant="primary"
          loading={busy}
          disabled={!hydrated}
          className="w-full"
        >
          Sign in
        </Button>
      </form>
    </Card>
  );
}

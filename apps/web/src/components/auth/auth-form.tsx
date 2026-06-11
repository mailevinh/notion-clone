"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { OAuthButtons } from "@/components/auth/oauth-buttons";

type Mode = "login" | "signup";
type Method = "password" | "otp";

export function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
  const router = useRouter();
  const supabase = createClient();
  const safeNext = next && next.startsWith("/") ? next : "/onboarding";

  const [method, setMethod] = useState<Method>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [awaitingCode, setAwaitingCode] = useState(false);
  const [busy, setBusy] = useState(false);

  const finish = () => {
    router.push(safeNext);
    router.refresh();
  };

  const submitPassword = async () => {
    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      finish();
      return;
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: name.trim() || email.split("@")[0] },
      },
    });
    if (error) throw error;
    if (data.session) {
      finish();
    } else {
      // Email confirmation is on (cloud default): a 6-digit code was emailed.
      setAwaitingCode(true);
      toast.success("Check your email for a 6-digit confirmation code.");
    }
  };

  const submitOtp = async () => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true },
    });
    if (error) throw error;
    setAwaitingCode(true);
    toast.success("Check your email for a 6-digit login code.");
  };

  const submitCode = async () => {
    // 'email' covers magic-link/OTP codes; older projects may issue signup-
    // typed tokens for brand-new accounts, hence the fallback.
    let { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: "email" });
    if (error) {
      const retry = await supabase.auth.verifyOtp({ email, token: code.trim(), type: "signup" });
      error = retry.error;
    }
    if (error) throw error;
    finish();
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (awaitingCode) await submitCode();
      else if (method === "password") await submitPassword();
      else await submitOtp();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex w-full max-w-sm flex-col gap-6">
      <div className="flex flex-col gap-1 text-center">
        <h1 className="text-2xl font-semibold">
          {mode === "login" ? "Welcome back" : "Create your account"}
        </h1>
        <p className="text-muted-foreground text-sm">
          {mode === "login"
            ? "Log in to your workspace"
            : "Start writing with your friends in minutes"}
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {awaitingCode ? (
          <>
            <div className="flex flex-col gap-2">
              <Label htmlFor="code">6-digit code from your email</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                autoFocus
              />
              <p className="text-muted-foreground text-xs">
                Sent to {email}.{" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => {
                    setAwaitingCode(false);
                    setCode("");
                  }}
                >
                  Use a different email
                </button>
              </p>
            </div>
            <Button type="submit" disabled={busy || code.trim().length < 6}>
              {busy ? "Verifying…" : "Verify code"}
            </Button>
          </>
        ) : (
          <>
            {mode === "signup" && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  placeholder="Ada Lovelace"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
            )}
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
            {method === "password" && (
              <div className="flex flex-col gap-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                />
              </div>
            )}
            <Button type="submit" disabled={busy}>
              {busy
                ? "Working…"
                : method === "password"
                  ? mode === "login"
                    ? "Log in"
                    : "Sign up"
                  : "Email me a code"}
            </Button>
            <button
              type="button"
              className="text-muted-foreground text-sm underline"
              onClick={() => setMethod(method === "password" ? "otp" : "password")}
            >
              {method === "password"
                ? "Email me a one-time code instead"
                : "Use a password instead"}
            </button>
          </>
        )}
      </form>

      {!awaitingCode && (
        <>
          <div className="flex items-center gap-3">
            <Separator className="flex-1" />
            <span className="text-muted-foreground text-xs">or</span>
            <Separator className="flex-1" />
          </div>
          <OAuthButtons next={safeNext} />
        </>
      )}

      <p className="text-muted-foreground text-center text-sm">
        {mode === "login" ? (
          <>
            No account?{" "}
            <Link className="underline" href="/signup">
              Sign up
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link className="underline" href="/login">
              Log in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

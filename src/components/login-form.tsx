"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";

export function LoginForm({ reason }: { reason?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(reason === "access" ? "Sign in with a NimbusLab account assigned to a tenant." : "");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { error: signInError } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (signInError) {
      setError("Sign-in failed. Check your email and password, or ask the administrator to confirm your account assignment.");
      setBusy(false);
      return;
    }
    router.replace("/console");
    router.refresh();
  }

  return <form onSubmit={(event) => void submit(event)} className="mt-7 space-y-4">
    <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} className="border-border/70 bg-background/50" /></div>
    <div className="space-y-2"><Label htmlFor="password">Password</Label><Input id="password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required maxLength={128} className="border-border/70 bg-background/50" /></div>
    {error && <p role="alert" className="rounded-lg border border-destructive/25 bg-destructive/10 p-3 text-xs text-red-200">{error}</p>}
    <Button type="submit" disabled={busy} className="h-10 w-full">{busy && <LoaderCircleIcon className="mr-2 size-4 animate-spin" />}{busy ? "Signing in…" : "Sign in"}</Button>
  </form>;
}

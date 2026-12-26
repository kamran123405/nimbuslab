import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { isSupabaseConfigured } from "@/lib/config";
import { getUserContext } from "@/lib/auth";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  if (isSupabaseConfigured() && await getUserContext()) redirect("/console");

  return <main className="login-shell">
    <section className="login-card">
      <div className="brand-mark mx-auto"><span className="text-lg font-semibold">N</span></div>
      <p className="eyebrow mt-5 text-center">NimbusLab · Problem 01</p>
      <h1 className="mt-2 text-center text-2xl font-semibold tracking-tight">Sign in to your cloud</h1>
      <p className="mt-2 text-center text-sm text-muted-foreground">Access your tenant’s virtual machines and usage.</p>
      {!isSupabaseConfigured() ? <div className="mt-6 rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-4 text-sm text-amber-100/80">The authentication backend is not configured. Ask the platform administrator to finish the Supabase setup.</div> : <LoginForm reason={typeof params.reason === "string" ? params.reason : undefined} />}
      <p className="mt-6 text-center text-xs text-muted-foreground">Accounts are provisioned by the NimbusLab administrator.</p>
    </section>
  </main>;
}

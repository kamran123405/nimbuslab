import { NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import type { UserContext } from "@/lib/types";

export type ApiContext = {
  supabase: SupabaseClient;
  user: User;
  context: UserContext;
};

export async function getApiContext(): Promise<ApiContext | NextResponse> {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "The Supabase backend is not configured yet." },
      { status: 503 },
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    return NextResponse.json({ error: "Sign in is required." }, { status: 401 });
  }

  const { data: memberships, error: membershipError } = await supabase
    .from("memberships")
    .select("role, tenant_id")
    .eq("user_id", data.user.id);
  if (membershipError) {
    return NextResponse.json({ error: "Could not load account access." }, { status: 500 });
  }
  if (!memberships?.length) {
    return NextResponse.json({ error: "This account is not assigned to a NimbusLab tenant." }, { status: 403 });
  }
  const tenantIds = memberships.map((membership) => membership.tenant_id);
  const { data: tenants, error: tenantError } = await supabase.from("tenants").select("id, name").in("id", tenantIds);
  if (tenantError) return NextResponse.json({ error: "Could not load tenant access." }, { status: 500 });
  const tenantNames = new Map((tenants ?? []).map((tenant) => [tenant.id, tenant.name]));

  const context: UserContext = {
    userId: data.user.id,
    email: data.user.email ?? "NimbusLab user",
    role: memberships.some((membership) => membership.role === "admin") ? "admin" : "tenant",
    tenantIds,
    tenantNames: tenantIds.map((id) => tenantNames.get(id) ?? "Tenant"),
  };
  return { supabase, user: data.user, context };
}

export function isApiContext(value: ApiContext | NextResponse): value is ApiContext {
  return !(value instanceof NextResponse);
}

export function databaseError(error: { message?: string; code?: string } | null, generic = "Request failed.") {
  const message = error?.message ?? generic;
  const upper = message.toUpperCase();
  const status = upper.includes("AUTH_REQUIRED")
    ? 401
    : upper.includes("PERMISSION_DENIED")
      ? 403
      : upper.includes("NOT_FOUND")
        ? 404
        : upper.includes("CAPACITY") || upper.includes("CONFLICT")
          ? 409
          : upper.includes("VALIDATION")
            ? 400
            : 500;
  return NextResponse.json(
    { error: status === 500 ? generic : message.replace(/^[A-Z_]+:\s*/, "") },
    { status },
  );
}

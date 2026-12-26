import { createClient } from "@/lib/supabase/server";
import type { UserContext } from "@/lib/types";

export async function getUserContext(): Promise<UserContext | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  const { data: memberships, error: membershipError } = await supabase
    .from("memberships")
    .select("role, tenant_id")
    .eq("user_id", data.user.id);
  if (membershipError || !memberships?.length) return null;

  const tenantIds = memberships.map((membership) => membership.tenant_id);
  const { data: tenants } = await supabase.from("tenants").select("id, name").in("id", tenantIds);
  const tenantNames = new Map((tenants ?? []).map((tenant) => [tenant.id, tenant.name]));

  const isAdmin = memberships.some((membership) => membership.role === "admin");
  return {
    userId: data.user.id,
    email: data.user.email ?? "NimbusLab user",
    role: isAdmin ? "admin" : "tenant",
    tenantIds,
    tenantNames: tenantIds.map((id) => tenantNames.get(id) ?? "Tenant"),
  };
}

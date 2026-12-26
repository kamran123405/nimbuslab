import { ConsoleDashboard } from "@/components/console-dashboard";
import { isSupabaseConfigured } from "@/lib/config";
import { demoEvents, demoHosts, DEMO_TENANTS, DEMO_VMS } from "@/lib/demo-data";
import { getUserContext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Host, PlacementPolicy, Tenant, Vm, VmEvent } from "@/lib/types";

const allowedViews = new Set(["overview", "hosts", "vms", "billing", "events"]);

export default async function ConsolePage({ searchParams }: PageProps<"/console">) {
  const params = await searchParams;
  const requestedView = typeof params.view === "string" ? params.view : "overview";
  const view = allowedViews.has(requestedView) ? requestedView : "overview";

  if (!isSupabaseConfigured()) {
    return <ConsoleDashboard view={view} demo context={null} initialHosts={demoHosts()} initialVms={DEMO_VMS} initialTenants={DEMO_TENANTS} initialEvents={demoEvents()} initialPolicy="best_fit" />;
  }

  const context = await getUserContext();
  if (!context) return <ConsoleDashboard view={view} demo={false} context={null} initialHosts={[]} initialVms={[]} initialTenants={[]} initialEvents={[]} initialPolicy="best_fit" initialError="This account has no NimbusLab tenant assignment. Ask the platform administrator to provision access." />;

  const supabase = await createClient();
  const [hostsResult, vmsResult, tenantsResult, eventsResult, policyResult] = await Promise.all([
    supabase.rpc("host_capacity_snapshot"),
    supabase.from("vms").select("*, image:os_images(id, name, family), tenant:tenants(id, name, slug)").order("created_at", { ascending: false }),
    supabase.from("tenants").select("id, name, slug").order("name"),
    supabase.from("vm_events").select("id, vm_id, tenant_id, actor_id, action, host_id, from_host_id, to_host_id, occurred_at, metadata").order("occurred_at", { ascending: false }).limit(100),
    supabase.from("system_settings").select("placement_policy").eq("id", 1).single(),
  ]);
  const failed = [hostsResult.error, vmsResult.error, tenantsResult.error, eventsResult.error, policyResult.error].some(Boolean);

  return <ConsoleDashboard
    view={view}
    demo={false}
    context={context}
    initialHosts={(hostsResult.data ?? []) as Host[]}
    initialVms={(vmsResult.data ?? []) as Vm[]}
    initialTenants={(tenantsResult.data ?? []) as Tenant[]}
    initialEvents={((eventsResult.data ?? []) as VmEvent[]).reverse()}
    initialPolicy={(policyResult.data?.placement_policy ?? "best_fit") as PlacementPolicy}
    initialError={failed ? "NimbusLab could not load all database data. Check the applied migration and database connection, then refresh." : undefined}
  />;
}

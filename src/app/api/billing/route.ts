import { NextResponse } from "next/server";
import { calculateBilling } from "@/lib/billing";
import { getApiContext, isApiContext, databaseError } from "@/lib/api-auth";
import type { Vm, VmEvent } from "@/lib/types";

export async function GET() {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const [vmsResult, eventsResult, tenantsResult] = await Promise.all([
    auth.supabase.from("vms").select("id, name, tenant_id, host_id, image_id, vcpu, ram_gb, status, created_at, terminated_at").order("created_at", { ascending: false }),
    auth.supabase.from("vm_events").select("id, vm_id, tenant_id, actor_id, action, host_id, from_host_id, to_host_id, occurred_at, metadata").order("occurred_at", { ascending: true }),
    auth.supabase.from("tenants").select("id, name, slug").order("name"),
  ]);
  if (vmsResult.error) return databaseError(vmsResult.error, "Could not load billing VMs.");
  if (eventsResult.error) return databaseError(eventsResult.error, "Could not load billing events.");
  if (tenantsResult.error) return databaseError(tenantsResult.error, "Could not load billing tenants.");
  const lines = calculateBilling((vmsResult.data ?? []) as Vm[], (eventsResult.data ?? []) as VmEvent[]);
  const tenants = tenantsResult.data ?? [];
  const byTenant = tenants.map((tenant) => {
    const tenantLines = lines.filter((line) => vmsResult.data?.find((vm) => vm.id === line.vmId)?.tenant_id === tenant.id);
    return { tenantId: tenant.id, tenantName: tenant.name, total: tenantLines.reduce((sum, line) => sum + line.totalCost, 0), lines: tenantLines };
  });
  return NextResponse.json({
    currency: "INR",
    rates: { perVcpuHour: 3, perRamGbHour: 0.5 },
    total: lines.reduce((sum, line) => sum + line.totalCost, 0),
    lines,
    tenants: byTenant,
  });
}

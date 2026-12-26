import { NextResponse } from "next/server";
import { calculateBilling } from "@/lib/billing";
import { getApiContext, isApiContext, databaseError } from "@/lib/api-auth";
import type { Vm, VmEvent } from "@/lib/types";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid tenant id." }, { status: 400 });
  }
  if (auth.context.role !== "admin" && !auth.context.tenantIds.includes(id)) {
    return NextResponse.json({ error: "Tenant access is not allowed." }, { status: 403 });
  }
  const [vmsResult, eventsResult] = await Promise.all([
    auth.supabase
      .from("vms")
      .select("id, name, tenant_id, host_id, image_id, vcpu, ram_gb, status, created_at, terminated_at")
      .eq("tenant_id", id),
    auth.supabase
      .from("vm_events")
      .select("id, vm_id, tenant_id, actor_id, action, host_id, from_host_id, to_host_id, occurred_at, metadata")
      .eq("tenant_id", id)
      .order("occurred_at", { ascending: true }),
  ]);
  if (vmsResult.error) return databaseError(vmsResult.error, "Could not load billing VMs.");
  if (eventsResult.error) return databaseError(eventsResult.error, "Could not load billing events.");
  const lines = calculateBilling((vmsResult.data ?? []) as Vm[], (eventsResult.data ?? []) as VmEvent[]);
  return NextResponse.json({
    tenantId: id,
    lines,
    total: lines.reduce((sum, line) => sum + line.totalCost, 0),
    currency: "INR",
    rates: { perVcpuHour: 3, perRamGbHour: 0.5 },
  });
}

import { NextResponse } from "next/server";
import { getApiContext, isApiContext, databaseError } from "@/lib/api-auth";

export async function GET() {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const { data, error } = await auth.supabase
    .from("vm_events")
    .select("id, vm_id, tenant_id, actor_id, action, host_id, from_host_id, to_host_id, occurred_at, metadata, vm:vms(name)")
    .order("occurred_at", { ascending: false })
    .limit(100);
  if (error) return databaseError(error, "Could not load the event log.");
  return NextResponse.json({ events: data ?? [] });
}

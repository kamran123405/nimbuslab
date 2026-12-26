import { NextResponse } from "next/server";
import { getApiContext, isApiContext, databaseError } from "@/lib/api-auth";
import type { VmEvent } from "@/lib/types";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const { id } = await params;
  const { data, error } = await auth.supabase
    .from("vm_events")
    .select("id, vm_id, tenant_id, actor_id, action, host_id, from_host_id, to_host_id, occurred_at, metadata")
    .eq("vm_id", id)
    .order("occurred_at", { ascending: false });
  if (error) return databaseError(error, "Could not load VM events.");
  return NextResponse.json({ events: (data ?? []) as VmEvent[] });
}

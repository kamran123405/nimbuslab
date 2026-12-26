import { NextResponse } from "next/server";
import { databaseError, type ApiContext } from "@/lib/api-auth";
import type { Vm } from "@/lib/types";

export async function runVmAction(auth: ApiContext, id: string, action: "start" | "stop" | "migrate" | "terminate", targetHostId?: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid VM id." }, { status: 400 });
  }
  if (action === "migrate" && (!targetHostId || targetHostId.length > 64)) {
    return NextResponse.json({ error: "Choose a target host." }, { status: 400 });
  }
  const { data, error } = await auth.supabase.rpc("apply_vm_action", {
    p_vm_id: id,
    p_action: action,
    p_target_host_id: targetHostId ?? null,
  });
  if (error) return databaseError(error, "Could not update VM.");
  return NextResponse.json({ vm: data as Vm });
}

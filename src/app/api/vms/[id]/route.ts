import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getApiContext, isApiContext, databaseError } from "@/lib/api-auth";

const actionSchema = z.object({
  action: z.enum(["start", "stop", "migrate", "terminate"]),
  targetHostId: z.string().optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Invalid VM id." }, { status: 400 });
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid VM action." }, { status: 400 });
  }
  const { data, error } = await auth.supabase.rpc("apply_vm_action", {
    p_vm_id: id,
    p_action: parsed.data.action,
    p_target_host_id: parsed.data.targetHostId ?? null,
  });
  if (error) return databaseError(error, "Could not update VM.");
  return NextResponse.json({ vm: data });
}

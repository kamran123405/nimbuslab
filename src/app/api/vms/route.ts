import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getApiContext, isApiContext, databaseError } from "@/lib/api-auth";
import type { Vm } from "@/lib/types";

const createVmSchema = z.object({
  name: z.string().trim().min(1).max(80),
  tenantId: z.string().uuid(),
  imageId: z.string().min(1),
  vcpu: z.number().int().min(1).max(24),
  ramGb: z.number().int().min(1).max(32),
});

export async function GET() {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const { data, error } = await auth.supabase
    .from("vms")
    .select("*, image:os_images(id, name, family), tenant:tenants(id, name, slug)")
    .order("created_at", { ascending: false });
  if (error) return databaseError(error, "Could not load VMs.");
  return NextResponse.json({ vms: (data ?? []) as Vm[] });
}

export async function POST(request: NextRequest) {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const parsed = createVmSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid VM request." }, { status: 400 });
  }
  const { data, error } = await auth.supabase.rpc("create_vm", {
    p_name: parsed.data.name,
    p_tenant_id: parsed.data.tenantId,
    p_image_id: parsed.data.imageId,
    p_vcpu: parsed.data.vcpu,
    p_ram_gb: parsed.data.ramGb,
  });
  if (error) return databaseError(error, "Could not create VM.");
  return NextResponse.json({ vm: data }, { status: 201 });
}

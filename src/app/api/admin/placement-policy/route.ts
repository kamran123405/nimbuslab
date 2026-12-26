import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getApiContext, isApiContext, databaseError } from "@/lib/api-auth";

const policySchema = z.object({ policy: z.enum(["best_fit", "first_fit"]) });

export async function GET() {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const { data, error } = await auth.supabase.from("system_settings").select("placement_policy").eq("id", 1).single();
  if (error) return databaseError(error, "Could not load placement policy.");
  return NextResponse.json({ policy: data.placement_policy });
}

export async function PATCH(request: NextRequest) {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const parsed = policySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose Best-Fit or First-Fit." }, { status: 400 });
  const { data, error } = await auth.supabase.rpc("set_placement_policy", { p_policy: parsed.data.policy });
  if (error) return databaseError(error, "Could not update placement policy.");
  return NextResponse.json({ policy: data });
}

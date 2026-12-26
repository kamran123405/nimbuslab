import { NextResponse } from "next/server";
import { getApiContext, isApiContext, databaseError } from "@/lib/api-auth";
import type { Tenant } from "@/lib/types";

export async function GET() {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const { data, error } = await auth.supabase.from("tenants").select("id, name, slug").order("name");
  if (error) return databaseError(error, "Could not load tenants.");
  return NextResponse.json({ tenants: (data ?? []) as Tenant[] });
}

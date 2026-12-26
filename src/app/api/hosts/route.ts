import { NextResponse } from "next/server";
import { getApiContext, isApiContext, databaseError } from "@/lib/api-auth";
import type { Host } from "@/lib/types";

export async function GET() {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const { data, error } = await auth.supabase.rpc("host_capacity_snapshot");
  if (error) return databaseError(error, "Could not load host capacity.");
  return NextResponse.json({ hosts: (data ?? []) as Host[] });
}

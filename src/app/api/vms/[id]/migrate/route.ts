import { NextResponse } from "next/server";
import { z } from "zod";
import { getApiContext, isApiContext } from "@/lib/api-auth";
import { runVmAction } from "@/lib/vm-actions";

const schema = z.object({ targetHostId: z.string().trim().min(1).max(64) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose a target host." }, { status: 400 });
  const { id } = await params;
  return runVmAction(auth, id, "migrate", parsed.data.targetHostId);
}

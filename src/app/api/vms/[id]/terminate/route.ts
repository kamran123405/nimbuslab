import { getApiContext, isApiContext } from "@/lib/api-auth";
import { runVmAction } from "@/lib/vm-actions";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getApiContext();
  if (!isApiContext(auth)) return auth;
  const { id } = await params;
  return runVmAction(auth, id, "terminate");
}

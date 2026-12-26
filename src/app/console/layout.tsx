import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/config";
import { getUserContext } from "@/lib/auth";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  if (isSupabaseConfigured() && !(await getUserContext())) redirect("/login?reason=access");
  return children;
}

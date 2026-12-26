"use client";

import { CircleHelpIcon, SearchIcon } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { SignOutButton } from "@/components/sign-out-button";

const titles: Record<string, string> = { overview: "Overview", hosts: "Compute hosts", vms: "Virtual machines", billing: "Billing", events: "Event log" };

export function SiteHeader({ view, demo }: { view: string; demo: boolean }) {
  return <header className="console-header">
    <div className="flex min-w-0 items-center gap-3"><SidebarTrigger className="-ml-1 text-muted-foreground" /><Separator orientation="vertical" className="h-5" /><div className="min-w-0"><div className="flex items-center gap-2 text-[11px] text-muted-foreground"><span className="hidden sm:inline">Platform</span><span className="hidden sm:inline text-border">/</span><span className="truncate text-foreground/75">{titles[view] ?? "Overview"}</span></div></div></div>
    <div className="flex items-center gap-2 sm:gap-3"><Badge variant="outline" className={demo ? "h-7 border-amber-400/25 bg-amber-400/10 px-2.5 text-[10px] font-medium text-amber-200" : "h-7 border-emerald-400/25 bg-emerald-400/10 px-2.5 text-[10px] font-medium text-emerald-300"}><span className={demo ? "status-dot bg-amber-300" : "status-dot bg-emerald-300"} />{demo ? "Preview mode" : "Systems nominal"}</Badge><button className="icon-button hidden sm:grid" aria-label="Search" title="Search"><SearchIcon className="size-4" /></button><button className="icon-button hidden sm:grid" aria-label="Help" title="Help"><CircleHelpIcon className="size-4" /></button><SignOutButton demo={demo} /></div>
  </header>;
}

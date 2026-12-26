"use client";

import Link from "next/link";
import { ActivityIcon, BoxesIcon, CircleDollarSignIcon, CloudCogIcon, CpuIcon, LayoutDashboardIcon, ServerIcon } from "lucide-react";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import type { UserContext } from "@/lib/types";

const navigation = [
  { view: "overview", label: "Overview", icon: LayoutDashboardIcon },
  { view: "hosts", label: "Compute hosts", icon: ServerIcon },
  { view: "vms", label: "Virtual machines", icon: BoxesIcon },
  { view: "billing", label: "Billing", icon: CircleDollarSignIcon },
  { view: "events", label: "Event log", icon: ActivityIcon },
];

export function AppSidebar({ activeView, context, demo }: { activeView: string; context: UserContext | null; demo: boolean }) {
  const accountLabel = demo ? "Preview workspace" : context?.role === "admin" ? "Platform admin" : context?.tenantNames[0] ?? "Tenant";
  return (
    <Sidebar collapsible="icon" className="border-sidebar-border/70">
      <SidebarHeader className="px-3 pb-4 pt-4">
        <SidebarMenu><SidebarMenuItem><SidebarMenuButton size="lg" className="h-12 cursor-default hover:bg-transparent">
          <span className="brand-mark"><CloudCogIcon className="size-5" /></span>
          <span className="grid min-w-0 text-left"><span className="truncate text-[15px] font-semibold tracking-tight">NimbusLab</span><span className="truncate text-[10px] font-medium uppercase tracking-[0.16em] text-sidebar-foreground/45">Cloud control plane</span></span>
        </SidebarMenuButton></SidebarMenuItem></SidebarMenu>
      </SidebarHeader>
      <SidebarContent className="px-2">
        <SidebarGroup>
          <SidebarGroupLabel className="px-2 text-[10px] uppercase tracking-[0.18em] text-sidebar-foreground/40">Workspace</SidebarGroupLabel>
          <SidebarGroupContent><SidebarMenu className="gap-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              return <SidebarMenuItem key={item.view}><SidebarMenuButton asChild isActive={activeView === item.view} tooltip={item.label} className="h-10 rounded-lg px-3 text-[13px]"><Link href={`/console?view=${item.view}`}><Icon className="size-4" /><span>{item.label}</span></Link></SidebarMenuButton></SidebarMenuItem>;
            })}
          </SidebarMenu></SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup className="mt-5">
          <SidebarGroupLabel className="px-2 text-[10px] uppercase tracking-[0.18em] text-sidebar-foreground/40">System</SidebarGroupLabel>
          <SidebarGroupContent><div className="side-system-card">
            <div className="flex items-center gap-2 text-xs font-medium text-sidebar-foreground/80"><CpuIcon className="size-3.5 text-primary" /><span>Resource pool</span></div>
            <div className="mt-3 grid grid-cols-2 gap-2"><div><span className="side-metric">04</span><span className="side-caption">hosts</span></div><div><span className="side-metric">24</span><span className="side-caption">vCPU / host</span></div></div>
          </div></SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-3"><div className="flex items-center gap-3 rounded-xl border border-sidebar-border bg-sidebar-accent/40 p-3">
        <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/15 text-xs font-bold text-primary">NL</div>
        <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-sidebar-foreground">{accountLabel}</p><p className="mt-0.5 truncate text-[10px] text-sidebar-foreground/45">{demo ? "Sample data" : context?.email}</p></div>
      </div></SidebarFooter>
    </Sidebar>
  );
}

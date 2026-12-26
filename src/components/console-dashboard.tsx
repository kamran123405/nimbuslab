"use client";

import { useCallback, useMemo, useState } from "react";
import { ActivityIcon, ArrowDownRightIcon, ArrowRightLeftIcon, ArrowUpRightIcon, BoxesIcon, CircleDollarSignIcon, CpuIcon, HardDriveIcon, Layers3Icon, PlusIcon, RefreshCwIcon, ServerIcon, ShieldCheckIcon, SparklesIcon, TimerIcon } from "lucide-react";
import { toast } from "sonner";
import { AppSidebar } from "@/components/app-sidebar";
import { SiteHeader } from "@/components/site-header";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SYSTEM } from "@/lib/config";
import { calculateBilling } from "@/lib/billing";
import type { BillingLine, Host, PlacementPolicy, Tenant, UserContext, Vm, VmEvent } from "@/lib/types";

type ConsoleDashboardProps = {
  view: string;
  demo: boolean;
  context: UserContext | null;
  initialHosts: Host[];
  initialVms: Vm[];
  initialTenants: Tenant[];
  initialEvents: VmEvent[];
  initialPolicy: PlacementPolicy;
  initialError?: string;
};

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const clock = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" });

function formatCurrency(value: number) { return currency.format(value); }
function formatDate(value: string) { return clock.format(new Date(value)); }
function percent(used: number, capacity: number) { return capacity > 0 ? Math.round((used / capacity) * 100) : 0; }

function StatusBadge({ status }: { status: Vm["status"] }) {
  const config = {
    running: { text: "Running", cls: "border-emerald-400/20 bg-emerald-300/[0.08] text-emerald-300", dot: "bg-emerald-300" },
    stopped: { text: "Stopped", cls: "border-amber-300/20 bg-amber-300/[0.08] text-amber-200", dot: "bg-amber-300" },
    terminated: { text: "Terminated", cls: "border-border bg-muted/60 text-muted-foreground", dot: "bg-muted-foreground/60" },
  }[status];
  return <Badge variant="outline" className={`gap-1.5 px-2 py-1 text-[10px] font-medium ${config.cls}`}><span className={`size-1.5 rounded-full ${config.dot}`} />{config.text}</Badge>;
}

function MetricCard({ label, value, detail, icon: Icon, trend }: { label: string; value: string; detail: string; icon: typeof ServerIcon; trend?: "up" | "down" }) {
  return <Card className="metric-card rounded-2xl">
    <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0 pb-3">
      <div><CardDescription className="text-[11px] font-medium uppercase tracking-[0.13em]">{label}</CardDescription><CardTitle className="mt-2 text-[27px] font-semibold tracking-[-0.045em] text-foreground">{value}</CardTitle></div>
      <div className="grid size-9 place-items-center rounded-xl border border-primary/15 bg-primary/[0.07] text-primary"><Icon className="size-4" /></div>
    </CardHeader>
    <CardContent className="flex items-center gap-1.5 border-t border-border/55 pt-3 text-[11px] text-muted-foreground">
      {trend === "up" ? <ArrowUpRightIcon className="size-3.5 text-emerald-300" /> : trend === "down" ? <ArrowDownRightIcon className="size-3.5 text-primary" /> : null}{detail}
    </CardContent>
  </Card>;
}

function HostCard({ host, compact = false }: { host: Host; compact?: boolean }) {
  const cpuPct = percent(host.used_vcpu, host.vcpu_capacity);
  const ramPct = percent(host.used_ram_gb, host.ram_gb);
  return <Card className="host-grid overflow-hidden rounded-2xl border-border/70 bg-card/75">
    <CardHeader className="pb-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3"><div className="grid size-9 place-items-center rounded-xl border border-primary/15 bg-primary/[0.07] text-primary"><ServerIcon className="size-4" /></div><div><CardTitle className="font-mono text-[13px] tracking-tight">{host.id}</CardTitle><CardDescription className="mt-1 text-[10px]">{host.name}</CardDescription></div></div>
        <Badge variant="outline" className="border-emerald-400/15 bg-emerald-300/[0.06] text-[9px] text-emerald-300">Online</Badge>
      </div>
    </CardHeader>
    <CardContent className="space-y-4">
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-border/50 bg-background/35 p-3">
        <div><p className="text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Physical</p><p className="mt-1.5 font-mono text-sm font-semibold">{host.physical_cores} <span className="text-[10px] font-normal text-muted-foreground">cores</span></p></div>
        <div><p className="text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Virtual CPU</p><p className="mt-1.5 font-mono text-sm font-semibold">{host.vcpu_capacity} <span className="text-[10px] font-normal text-muted-foreground">vCPU</span></p></div>
        <div><p className="text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Overcommit</p><p className="mt-1.5 font-mono text-sm font-semibold">{Number(host.cpu_overcommit).toFixed(1)}×</p></div>
        <div><p className="text-[9px] uppercase tracking-[0.12em] text-muted-foreground">Memory</p><p className="mt-1.5 font-mono text-sm font-semibold">{host.ram_gb} <span className="text-[10px] font-normal text-muted-foreground">GB</span></p></div>
      </div>
      <div className="space-y-3">
        <div><div className="mb-1.5 flex justify-between text-[10px]"><span className="text-muted-foreground">Virtual CPU</span><span className="font-mono text-foreground/80">{host.used_vcpu} / {host.vcpu_capacity} <span className="text-muted-foreground">({cpuPct}%)</span></span></div><Progress value={cpuPct} className="h-1.5 bg-muted [&>div]:bg-primary" /></div>
        <div><div className="mb-1.5 flex justify-between text-[10px]"><span className="text-muted-foreground">RAM</span><span className="font-mono text-foreground/80">{host.used_ram_gb} / {host.ram_gb} GB <span className="text-muted-foreground">({ramPct}%)</span></span></div><Progress value={ramPct} className="h-1.5 bg-muted [&>div]:bg-chart-2" /></div>
      </div>
      {!compact && <div className="flex justify-between border-t border-border/50 pt-3 text-[10px]"><span className="text-muted-foreground">Available capacity</span><span className="font-mono text-primary">{host.free_vcpu} vCPU · {host.free_ram_gb} GB RAM</span></div>}
    </CardContent>
  </Card>;
}

function ConsoleDashboard(props: ConsoleDashboardProps) {
  const { view, demo, context, initialHosts, initialVms, initialTenants, initialEvents, initialPolicy, initialError } = props;
  const [hosts, setHosts] = useState(initialHosts);
  const [vms, setVms] = useState(initialVms);
  const [tenants, setTenants] = useState(initialTenants);
  const [events, setEvents] = useState(initialEvents);
  const [policy, setPolicy] = useState(initialPolicy);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError ?? "");
  const [createOpen, setCreateOpen] = useState(false);
  const [terminateVm, setTerminateVm] = useState<Vm | null>(null);
  const [search, setSearch] = useState("");
  const isAdmin = demo || context?.role === "admin";

  const refresh = useCallback(async () => {
    if (demo) return;
    setBusy(true);
    setError("");
    try {
      const responses = await Promise.all([
        fetch("/api/hosts", { cache: "no-store" }),
        fetch("/api/vms", { cache: "no-store" }),
        fetch("/api/tenants", { cache: "no-store" }),
        fetch("/api/events", { cache: "no-store" }),
        fetch("/api/admin/placement-policy", { cache: "no-store" }),
      ]);
      const payloads = await Promise.all(responses.map((response) => response.json()));
      const failedIndex = responses.findIndex((response) => !response.ok);
      if (failedIndex >= 0) throw new Error(payloads[failedIndex]?.error ?? "Could not load NimbusLab data.");
      setHosts(payloads[0].hosts ?? []);
      setVms(payloads[1].vms ?? []);
      setTenants(payloads[2].tenants ?? []);
      setEvents(payloads[3].events ?? []);
      setPolicy(payloads[4].policy ?? "best_fit");
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Could not load NimbusLab data.";
      setError(message);
    } finally {
      setBusy(false);
    }
  }, [demo]);

  const billLines = useMemo(() => calculateBilling(vms, events), [vms, events]);
  const visibleVms = vms.filter((vm) => `${vm.name} ${vm.host_id} ${vm.tenant?.name ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  const tenantForVm = (vm: Vm) => vm.tenant?.name ?? tenants.find((tenant) => tenant.id === vm.tenant_id)?.name ?? "Workspace";

  async function createVm(payload: { name: string; tenantId: string; imageId: string; vcpu: number; ramGb: number }) {
    if (demo) return;
    setBusy(true);
    try {
      const response = await fetch("/api/vms", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not create VM.");
      setCreateOpen(false);
      toast.success(`${payload.name} is running on ${body.vm?.host_id ?? "its assigned host"}.`);
      await refresh();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Could not create VM.");
    } finally { setBusy(false); }
  }

  async function changeVm(vm: Vm, action: "start" | "stop" | "migrate" | "terminate", targetHostId?: string) {
    if (demo) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/vms/${vm.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, targetHostId }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not update VM.");
      toast.success(action === "migrate" ? `${vm.name} migrated to ${targetHostId}.` : `${vm.name} ${action === "start" ? "started" : action === "stop" ? "stopped" : "terminated"}.`);
      setTerminateVm(null);
      await refresh();
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : "Could not update VM.");
    } finally { setBusy(false); }
  }

  async function changePolicy(value: boolean) {
    if (demo || !isAdmin) return;
    const nextPolicy: PlacementPolicy = value ? "first_fit" : "best_fit";
    setPolicy(nextPolicy);
    try {
      const response = await fetch("/api/admin/placement-policy", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ policy: nextPolicy }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not update placement policy.");
      toast.success(`Placement policy set to ${nextPolicy === "best_fit" ? "Best-Fit" : "First-Fit"}.`);
    } catch (caught) {
      setPolicy(nextPolicy === "best_fit" ? "first_fit" : "best_fit");
      toast.error(caught instanceof Error ? caught.message : "Could not update placement policy.");
    }
  }

  return <SidebarProvider style={{ "--sidebar-width": "16.5rem", "--sidebar-width-icon": "3.5rem", "--header-height": "4rem" } as React.CSSProperties}>
    <AppSidebar activeView={view} context={context} demo={demo} />
    <SidebarInset className="min-w-0 bg-transparent">
      <SiteHeader view={view} demo={demo} />
      <main className="min-w-0 flex-1">
        <div className="page-wrap">
          {demo && <div className="preview-banner"><div className="flex items-start gap-2.5"><SparklesIcon className="mt-0.5 size-4 shrink-0 text-amber-200" /><p><span className="font-semibold text-amber-100">Preview data.</span> This workspace shows sample hosts and VMs. Connect Supabase and apply the migration to enable sign-in and persisted operations.</p></div><a href="/README.md" className="shrink-0 text-[10px] font-semibold text-amber-100 underline decoration-amber-100/30 underline-offset-4">Setup guide</a></div>}
          {error && <div role="alert" className="mb-5 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-xs text-red-200">{error}</div>}
          <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div><p className="eyebrow">NimbusLab · Infrastructure as a service</p><h1 className="page-title">{view === "overview" ? "Cloud overview" : view === "hosts" ? "Compute hosts" : view === "vms" ? "Virtual machines" : view === "billing" ? "Usage & billing" : "Event log"}</h1><p className="page-subtitle">{view === "overview" ? "A live read on your shared compute pool, workload health, and measured usage." : view === "hosts" ? "Physical capacity, CPU overcommit, and live resource headroom across the cluster." : view === "vms" ? "Provision, control, and migrate virtual machines across the NimbusLab pool." : view === "billing" ? "Charges accrue only during each VM’s Running intervals." : "An append-only record of VM creation, lifecycle transitions, and host migrations."}</p></div>
            <div className="flex flex-wrap items-center gap-2"><Button variant="outline" size="sm" className="h-9 gap-2 border-border/70 bg-card/70 text-xs" onClick={() => void refresh()} disabled={busy || demo}><RefreshCwIcon className={`size-3.5 ${busy ? "animate-spin" : ""}`} />Refresh</Button>{view !== "hosts" && <Button className="h-9 gap-2 rounded-lg px-3.5 text-xs font-semibold" onClick={() => setCreateOpen(true)} disabled={demo || busy}><PlusIcon className="size-3.5" />Create VM</Button>}</div>
          </div>

          {view === "overview" && <OverviewView hosts={hosts} vms={vms} events={events} lines={billLines} policy={policy} isAdmin={isAdmin} demo={demo} onPolicyChange={changePolicy} tenantForVm={tenantForVm} />}
          {view === "hosts" && <HostsView hosts={hosts} />}
          {view === "vms" && <VmsView vms={visibleVms} hosts={hosts} isAdmin={isAdmin} demo={demo} busy={busy} search={search} setSearch={setSearch} onCreate={() => setCreateOpen(true)} onAction={changeVm} onTerminate={setTerminateVm} tenantForVm={tenantForVm} />}
          {view === "billing" && <BillingView vms={vms} lines={billLines} total={billLines.reduce((sum, line) => sum + line.totalCost, 0)} tenants={tenants} demo={demo} context={context} />}
          {view === "events" && <EventsView events={events} vms={vms} tenants={tenants} />}

          <div className="mt-8 flex flex-col justify-between gap-2 border-t border-border/50 pt-4 text-[10px] text-muted-foreground sm:flex-row sm:items-center"><span className="flex items-center gap-1.5"><ShieldCheckIcon className="size-3.5 text-primary/70" />Tenant access is enforced by Supabase RLS and transactional RPCs.</span><span className="font-mono tracking-wide">NIMBUSLAB · PROBLEM 01</span></div>
        </div>
      </main>
    </SidebarInset>
    <CreateVmDialog open={createOpen} onOpenChange={setCreateOpen} tenants={tenants} context={context} demo={demo} busy={busy} onSubmit={createVm} />
    <AlertDialog open={Boolean(terminateVm)} onOpenChange={(open) => { if (!open) setTerminateVm(null); }}>
      <AlertDialogContent className="border-border bg-card text-foreground"><AlertDialogHeader><AlertDialogTitle>Terminate {terminateVm?.name}?</AlertDialogTitle><AlertDialogDescription>This VM will stop consuming host capacity and remain in the event log for billing history. Termination cannot be reversed.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel className="border-border bg-muted/50">Keep VM</AlertDialogCancel><AlertDialogAction className="bg-destructive text-white hover:bg-destructive/85" onClick={() => terminateVm && void changeVm(terminateVm, "terminate")}>Terminate VM</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
    </AlertDialog>
  </SidebarProvider>;
}

function OverviewView({ hosts, vms, events, lines, policy, isAdmin, demo, onPolicyChange, tenantForVm }: { hosts: Host[]; vms: Vm[]; events: VmEvent[]; lines: BillingLine[]; policy: PlacementPolicy; isAdmin: boolean; demo: boolean; onPolicyChange: (value: boolean) => void; tenantForVm: (vm: Vm) => string }) {
  const totalVcpu = hosts.reduce((sum, host) => sum + host.vcpu_capacity, 0);
  const usedVcpu = hosts.reduce((sum, host) => sum + host.used_vcpu, 0);
  const totalRam = hosts.reduce((sum, host) => sum + host.ram_gb, 0);
  const usedRam = hosts.reduce((sum, host) => sum + host.used_ram_gb, 0);
  const total = lines.reduce((sum, line) => sum + line.totalCost, 0);
  const vmById = new Map(vms.map((vm) => [vm.id, vm]));
  return <div className="space-y-6">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <MetricCard label="Compute hosts" value={`${hosts.length.toString().padStart(2, "0")} / 04`} detail="All nodes in the pool" icon={ServerIcon} />
      <MetricCard label="Running instances" value={runningVmsLabel(vms)} detail={`${vms.filter((vm) => vm.status === "stopped").length} stopped · ${vms.filter((vm) => vm.status === "terminated").length} terminated`} icon={Layers3Icon} trend="up" />
      <MetricCard label="Virtual CPU" value={`${usedVcpu} / ${totalVcpu}`} detail={`${percent(usedVcpu, totalVcpu)}% allocated · RAM ${usedRam}/${totalRam} GB`} icon={CpuIcon} />
      <MetricCard label="Accrued usage" value={formatCurrency(total)} detail="Running-time metering · INR" icon={CircleDollarSignIcon} />
    </div>

    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.85fr)]">
      <section className="data-panel p-4 sm:p-5">
        <div className="mb-4 flex items-start justify-between gap-4"><div><h2 className="text-sm font-semibold tracking-tight">Host utilization</h2><p className="mt-1 text-[11px] text-muted-foreground">Live capacity across the four-node cluster</p></div><Badge variant="outline" className="border-primary/20 bg-primary/[0.06] text-[10px] text-primary">{percent(usedVcpu, totalVcpu)}% cluster CPU</Badge></div>
        <div className="grid gap-3 md:grid-cols-2">{hosts.map((host) => <HostCard key={host.id} host={host} compact />)}</div>
      </section>
      <div className="space-y-5">
        <section className="data-panel p-4 sm:p-5">
          <div className="flex items-start justify-between"><div><h2 className="text-sm font-semibold tracking-tight">Placement policy</h2><p className="mt-1 text-[11px] text-muted-foreground">Controls new placement and restart balancing</p></div><div className="grid size-8 place-items-center rounded-lg bg-primary/[0.08] text-primary"><ArrowRightLeftIcon className="size-4" /></div></div>
          <div className="mt-5 flex items-center justify-between rounded-xl border border-border/60 bg-background/30 px-3.5 py-3"><div><p className="text-xs font-semibold">{policy === "best_fit" ? "Best-Fit" : "First-Fit"}</p><p className="mt-1 text-[10px] text-muted-foreground">{policy === "best_fit" ? "Pack workloads onto the closest-fitting host." : "Use the first host with enough free capacity."}</p></div><Switch checked={policy === "first_fit"} onCheckedChange={onPolicyChange} disabled={!isAdmin || demo} aria-label="Switch placement policy" /></div>
          {!isAdmin && <p className="mt-2 text-[10px] text-muted-foreground">Only platform administrators can change policy.</p>}
          {demo && <p className="mt-2 text-[10px] text-amber-200/70">Connect Supabase to apply policy changes.</p>}
          <div className="mt-4 grid grid-cols-2 gap-2 text-[10px]"><div className="rounded-lg bg-muted/45 p-2.5"><p className="text-muted-foreground">Capacity / host</p><p className="mt-1 font-mono text-foreground">24 vCPU · 32 GB</p></div><div className="rounded-lg bg-muted/45 p-2.5"><p className="text-muted-foreground">Billing rates</p><p className="mt-1 font-mono text-foreground">₹3 / vCPU-hr</p></div></div>
        </section>
        <section className="data-panel p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between"><div><h2 className="text-sm font-semibold tracking-tight">Recent events</h2><p className="mt-1 text-[11px] text-muted-foreground">Latest workload activity</p></div><ActivityIcon className="size-4 text-muted-foreground" /></div>
          <div className="space-y-0">{events.slice(0, 4).map((event) => { const vm = vmById.get(event.vm_id); return <EventLine key={event.id} event={event} vmName={vm?.name ?? event.vm_id} tenantName={vm ? tenantForVm(vm) : "Workspace"} compact />; })}</div>
        </section>
      </div>
    </div>
  </div>;
}

function runningVmsLabel(vms: Vm[]) { return String(vms.filter((vm) => vm.status === "running").length).padStart(2, "0"); }

function HostsView({ hosts }: { hosts: Host[] }) {
  const cpuCapacity = hosts.reduce((sum, host) => sum + host.vcpu_capacity, 0);
  const cpuUsed = hosts.reduce((sum, host) => sum + host.used_vcpu, 0);
  const ramCapacity = hosts.reduce((sum, host) => sum + host.ram_gb, 0);
  const ramUsed = hosts.reduce((sum, host) => sum + host.used_ram_gb, 0);
  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-3"><MetricCard label="Physical cores" value={String(hosts.reduce((sum, host) => sum + host.physical_cores, 0))} detail={`${hosts.length} hosts · 16 cores each`} icon={CpuIcon} /><MetricCard label="Virtual CPU pool" value={`${cpuUsed} / ${cpuCapacity}`} detail={`${cpuCapacity - cpuUsed} vCPU available`} icon={Layers3Icon} /><MetricCard label="RAM pool" value={`${ramUsed} / ${ramCapacity} GB`} detail={`${ramCapacity - ramUsed} GB available · no overcommit`} icon={HardDriveIcon} /></div>
    <div className="grid gap-4 lg:grid-cols-2">{hosts.map((host) => <HostCard key={host.id} host={host} />)}</div>
  </div>;
}

function VmsView({ vms, hosts, isAdmin, demo, busy, search, setSearch, onCreate, onAction, onTerminate, tenantForVm }: { vms: Vm[]; hosts: Host[]; isAdmin: boolean; demo: boolean; busy: boolean; search: string; setSearch: (value: string) => void; onCreate: () => void; onAction: (vm: Vm, action: "start" | "stop" | "migrate" | "terminate", targetHostId?: string) => Promise<void>; onTerminate: (vm: Vm) => void; tenantForVm: (vm: Vm) => string }) {
  return <section className="data-panel">
    <div className="flex flex-col gap-3 border-b border-border/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div><h2 className="text-sm font-semibold tracking-tight">Instance inventory</h2><p className="mt-1 text-[11px] text-muted-foreground">{vms.length} visible VM{vms.length === 1 ? "" : "s"} · tenant-scoped</p></div><div className="flex flex-col gap-2 sm:flex-row"><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search VM or host…" className="h-9 w-full border-border/70 bg-background/45 text-xs sm:w-48" /><Button onClick={onCreate} disabled={demo || busy} className="h-9 gap-2 text-xs"><PlusIcon className="size-3.5" />Create VM</Button></div></div>
    {vms.length ? <div className="overflow-x-auto"><Table><TableHeader><TableRow className="border-border/60 hover:bg-transparent"><TableHead className="pl-5 text-[10px] uppercase tracking-[0.12em]">Instance</TableHead><TableHead className="text-[10px] uppercase tracking-[0.12em]">Tenant</TableHead><TableHead className="text-[10px] uppercase tracking-[0.12em]">Host</TableHead><TableHead className="text-[10px] uppercase tracking-[0.12em]">Resources</TableHead><TableHead className="text-[10px] uppercase tracking-[0.12em]">State</TableHead><TableHead className="pr-5 text-right text-[10px] uppercase tracking-[0.12em]">Actions</TableHead></TableRow></TableHeader><TableBody>{vms.map((vm) => <TableRow key={vm.id} className="border-border/50 hover:bg-muted/20"><TableCell className="pl-5"><p className="font-mono text-xs font-semibold">{vm.name}</p><p className="mt-1 text-[10px] text-muted-foreground">{vm.image?.name ?? SYSTEM.osImages.find((image) => image.id === vm.image_id)?.name ?? vm.image_id}</p></TableCell><TableCell className="text-xs text-muted-foreground">{tenantForVm(vm)}</TableCell><TableCell className="font-mono text-xs text-primary/90">{vm.host_id}</TableCell><TableCell><p className="font-mono text-xs">{vm.vcpu} vCPU</p><p className="mt-1 font-mono text-[10px] text-muted-foreground">{vm.ram_gb} GB RAM</p></TableCell><TableCell><StatusBadge status={vm.status} /></TableCell><TableCell className="pr-5"><div className="vm-actions justify-end"><Button variant="outline" size="sm" className="h-7 border-border/70 px-2 text-[10px]" disabled={demo || busy || vm.status === "terminated"} onClick={() => void onAction(vm, vm.status === "running" ? "stop" : "start")}>{vm.status === "running" ? "Stop" : "Start"}</Button>{isAdmin && vm.status === "running" && <select className="form-control h-7 w-[122px] px-2 text-[10px]" disabled={demo || busy} value="" aria-label={`Migrate ${vm.name}`} onChange={(event) => { if (event.target.value) void onAction(vm, "migrate", event.target.value); }}><option value="">Migrate to…</option>{hosts.filter((host) => host.id !== vm.host_id).map((host) => <option key={host.id} value={host.id}>{host.id} · {host.free_vcpu} vCPU free</option>)}</select>}<Button variant="ghost" size="sm" className="h-7 px-2 text-[10px] text-muted-foreground hover:text-destructive" disabled={demo || busy || vm.status === "terminated"} onClick={() => onTerminate(vm)}>Terminate</Button></div></TableCell></TableRow>)}</TableBody></Table></div> : <div className="empty-state m-4"><BoxesIcon className="mx-auto size-6 text-muted-foreground/60" /><p className="mt-3 text-xs font-medium">{search ? "No VMs match this search." : "No virtual machines yet."}</p><p className="mt-1 text-[10px] text-muted-foreground">Create an instance to place it in the shared host pool.</p><Button size="sm" className="mt-4 gap-2 text-xs" onClick={onCreate} disabled={demo || busy}><PlusIcon className="size-3.5" />Create VM</Button></div>}
  </section>;
}

function BillingView({ vms, lines, total, tenants, demo, context }: { vms: Vm[]; lines: BillingLine[]; total: number; tenants: Tenant[]; demo: boolean; context: UserContext | null }) {
  const visibleTenants = context?.role === "admin" ? tenants : tenants.filter((tenant) => context?.tenantIds.includes(tenant.id));
  const vmName = new Map(vms.map((vm) => [vm.id, vm.name]));
  return <div className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(220px,0.6fr)]">
      <Card className="metric-card rounded-2xl"><CardContent className="flex items-center justify-between gap-4 p-5 sm:p-6"><div><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Accrued charges</p><p className="mt-2 text-3xl font-semibold tracking-tight">{formatCurrency(total)}</p><p className="mt-2 text-[11px] text-muted-foreground">{demo ? "Sample events · running intervals only" : "Calculated from recorded Running intervals"}</p></div><div className="grid size-11 place-items-center rounded-2xl border border-primary/15 bg-primary/[0.07] text-primary"><CircleDollarSignIcon className="size-5" /></div></CardContent></Card>
      <Card className="rounded-2xl border-border/70 bg-card/75"><CardContent className="p-5"><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Metering rates</p><div className="mt-3 flex items-center justify-between text-xs"><span>vCPU-hour</span><span className="font-mono font-semibold">₹3.00</span></div><div className="mt-2 flex items-center justify-between text-xs"><span>RAM GB-hour</span><span className="font-mono font-semibold">₹0.50</span></div><Separator className="my-3" /><p className="text-[10px] leading-5 text-muted-foreground">Stopped intervals are excluded. Running VMs accrue through the current time.</p></CardContent></Card>
    </div>
    <section className="data-panel"><div className="border-b border-border/60 p-4 sm:p-5"><h2 className="text-sm font-semibold tracking-tight">VM charge breakdown</h2><p className="mt-1 text-[11px] text-muted-foreground">{context?.role === "admin" ? "Platform-wide billing across visible tenants" : "Your tenant’s billed workloads"}</p></div>
      {lines.length ? <div className="overflow-x-auto"><Table><TableHeader><TableRow className="border-border/60 hover:bg-transparent"><TableHead className="pl-5 text-[10px] uppercase tracking-widest">VM</TableHead><TableHead className="text-[10px] uppercase tracking-widest">Running time</TableHead><TableHead className="text-[10px] uppercase tracking-widest">Compute</TableHead><TableHead className="text-[10px] uppercase tracking-widest">Memory</TableHead><TableHead className="pr-5 text-right text-[10px] uppercase tracking-widest">Total</TableHead></TableRow></TableHeader><TableBody>{lines.map((line) => <TableRow key={line.vmId} className="border-border/50"><TableCell className="pl-5"><p className="font-mono text-xs font-semibold">{vmName.get(line.vmId) ?? line.vmName}</p><p className="mt-1 text-[10px] text-muted-foreground">{line.vcpu} vCPU · {line.ramGb} GB RAM</p></TableCell><TableCell className="font-mono text-xs">{(line.runningSeconds / 3600).toFixed(2)} hr</TableCell><TableCell className="font-mono text-xs">{formatCurrency(line.cpuCost)}</TableCell><TableCell className="font-mono text-xs">{formatCurrency(line.ramCost)}</TableCell><TableCell className="pr-5 text-right font-mono text-xs font-semibold text-primary">{formatCurrency(line.totalCost)}</TableCell></TableRow>)}</TableBody></Table></div> : <div className="empty-state m-4"><TimerIcon className="mx-auto size-6 text-muted-foreground/60" /><p className="mt-3 text-xs font-medium">No usage has been recorded.</p><p className="mt-1 text-[10px] text-muted-foreground">Charges appear after a VM enters the Running state.</p></div>}
      {!!visibleTenants.length && <div className="border-t border-border/50 px-5 py-3 text-[10px] text-muted-foreground">Visible tenant scope: {visibleTenants.map((tenant) => tenant.name).join(" · ")}</div>}
    </section>
  </div>;
}

function EventsView({ events, vms, tenants }: { events: VmEvent[]; vms: Vm[]; tenants: Tenant[] }) {
  const vmById = new Map(vms.map((vm) => [vm.id, vm]));
  const tenantById = new Map(tenants.map((tenant) => [tenant.id, tenant.name]));
  return <section className="data-panel"><div className="border-b border-border/60 p-4 sm:p-5"><h2 className="text-sm font-semibold tracking-tight">Immutable activity timeline</h2><p className="mt-1 text-[11px] text-muted-foreground">Every start, stop, termination, creation, and migration is retained.</p></div><div className="p-4 sm:p-5">{events.length ? <div className="space-y-0">{events.map((event) => { const vm = vmById.get(event.vm_id); return <EventLine key={event.id} event={event} vmName={vm?.name ?? event.vm_id} tenantName={tenantById.get(event.tenant_id) ?? "Workspace"} />; })}</div> : <div className="empty-state"><ActivityIcon className="mx-auto size-6 text-muted-foreground/60" /><p className="mt-3 text-xs font-medium">No events yet.</p><p className="mt-1 text-[10px] text-muted-foreground">Lifecycle activity will appear here.</p></div>}</div></section>;
}

function EventLine({ event, vmName, tenantName, compact = false }: { event: VmEvent; vmName: string; tenantName: string; compact?: boolean }) {
  const icon = event.action === "migrated" ? <ArrowRightLeftIcon className="size-3.5" /> : event.action === "started" || event.action === "created" ? <ArrowUpRightIcon className="size-3.5" /> : <ArrowDownRightIcon className="size-3.5" />;
  const message = event.action === "migrated" ? `migrated from ${event.from_host_id ?? "—"} to ${event.to_host_id ?? event.host_id ?? "—"}` : event.action;
  return <div className={`flex items-start gap-3 border-b border-border/40 last:border-b-0 ${compact ? "py-2.5" : "py-3.5"}`}><div className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg ${event.action === "migrated" ? "bg-chart-2/10 text-chart-2" : event.action === "started" || event.action === "created" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>{icon}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px]"><span className="font-semibold text-foreground">{vmName}</span><span className="text-muted-foreground">{message}</span></div><div className="mt-1 flex flex-wrap gap-x-2 text-[9px] text-muted-foreground"><span>{tenantName}</span>{event.host_id && <><span>·</span><span className="font-mono">{event.host_id}</span></>}<span>·</span><span>{formatDate(event.occurred_at)}</span></div></div><Badge variant="outline" className="mt-0.5 hidden h-5 shrink-0 px-1.5 text-[9px] uppercase tracking-wide text-muted-foreground sm:inline-flex">{event.action}</Badge></div>;
}

function CreateVmDialog({ open, onOpenChange, tenants, context, demo, busy, onSubmit }: { open: boolean; onOpenChange: (open: boolean) => void; tenants: Tenant[]; context: UserContext | null; demo: boolean; busy: boolean; onSubmit: (payload: { name: string; tenantId: string; imageId: string; vcpu: number; ramGb: number }) => Promise<void> }) {
  const availableTenants = context?.role === "admin" ? tenants.filter((tenant) => tenant.slug !== "operations") : tenants.filter((tenant) => context?.tenantIds.includes(tenant.id));
  const [name, setName] = useState("");
  const [tenantId, setTenantId] = useState(availableTenants[0]?.id ?? "");
  const [imageId, setImageId] = useState<string>(SYSTEM.osImages[0].id);
  const [vcpu, setVcpu] = useState("2");
  const [ramGb, setRamGb] = useState("4");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tenantId) return;
    await onSubmit({ name: name.trim(), tenantId, imageId, vcpu: Number(vcpu), ramGb: Number(ramGb) });
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="border-border bg-card text-foreground sm:max-w-[510px]"><DialogHeader><DialogTitle className="text-lg tracking-tight">Create virtual machine</DialogTitle><DialogDescription>Choose a tenant and resource size. NimbusLab places new VMs in Running state.</DialogDescription></DialogHeader><form onSubmit={(event) => void submit(event)} className="space-y-4 pt-1">
    <div><Label htmlFor="vm-name" className="form-label">Instance name</Label><Input id="vm-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. ml-training-02" maxLength={80} required className="border-border/70 bg-background/50" /></div>
    <div className="grid gap-4 sm:grid-cols-2"><div><Label className="form-label">Tenant</Label><select value={tenantId} onChange={(event) => setTenantId(event.target.value)} className="form-control" required disabled={context?.role !== "admin" || availableTenants.length < 2}>{availableTenants.map((tenant) => <option key={tenant.id} value={tenant.id}>{tenant.name}</option>)}</select></div><div><Label className="form-label">OS image</Label><select value={imageId} onChange={(event) => setImageId(event.target.value)} className="form-control">{SYSTEM.osImages.map((image) => <option key={image.id} value={image.id}>{image.name}</option>)}</select></div></div>
    <div className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor="vm-vcpu" className="form-label">vCPU · 1 to 24</Label><Input id="vm-vcpu" type="number" min="1" max="24" value={vcpu} onChange={(event) => setVcpu(event.target.value)} required className="border-border/70 bg-background/50 font-mono" /></div><div><Label htmlFor="vm-ram" className="form-label">RAM GB · 1 to 32</Label><Input id="vm-ram" type="number" min="1" max="32" value={ramGb} onChange={(event) => setRamGb(event.target.value)} required className="border-border/70 bg-background/50 font-mono" /></div></div>
    {demo && <p className="rounded-lg border border-amber-300/15 bg-amber-300/[0.05] px-3 py-2 text-[10px] text-amber-100/75">Preview mode is read-only. Connect Supabase before provisioning workloads.</p>}
    <DialogFooter className="pt-1"><Button type="button" variant="outline" className="border-border" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={demo || busy || !tenantId} className="gap-2"><PlusIcon className="size-3.5" />Provision VM</Button></DialogFooter>
  </form></DialogContent></Dialog>;
}

export { ConsoleDashboard };

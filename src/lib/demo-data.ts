import { SYSTEM, VCPU_PER_HOST } from "@/lib/config";
import type { Host, Tenant, Vm, VmEvent } from "@/lib/types";

export const DEMO_TENANTS: Tenant[] = [
  { id: "tenant-ai-lab", name: "AI Research Lab", slug: "ai-lab" },
  { id: "tenant-cse-3", name: "CSE Project Group 3", slug: "cse-project-3" },
  { id: "tenant-cloud-lab", name: "Cloud Computing Lab", slug: "cloud-lab" },
];

export const DEMO_VMS: Vm[] = [
  {
    id: "vm-0214",
    name: "ml-training-01",
    tenant_id: DEMO_TENANTS[0].id,
    host_id: "host-01",
    image_id: "ubuntu-2404",
    vcpu: 8,
    ram_gb: 12,
    status: "running",
    created_at: "2026-12-26T08:35:00.000Z",
    terminated_at: null,
    image: SYSTEM.osImages[0],
    tenant: DEMO_TENANTS[0],
  },
  {
    id: "vm-0213",
    name: "api-staging",
    tenant_id: DEMO_TENANTS[1].id,
    host_id: "host-01",
    image_id: "debian-12",
    vcpu: 4,
    ram_gb: 8,
    status: "running",
    created_at: "2026-12-25T15:12:00.000Z",
    terminated_at: null,
    image: SYSTEM.osImages[1],
    tenant: DEMO_TENANTS[1],
  },
  {
    id: "vm-0212",
    name: "lab-node-07",
    tenant_id: DEMO_TENANTS[2].id,
    host_id: "host-02",
    image_id: "rocky-9",
    vcpu: 6,
    ram_gb: 16,
    status: "stopped",
    created_at: "2026-12-25T11:04:00.000Z",
    terminated_at: null,
    image: SYSTEM.osImages[2],
    tenant: DEMO_TENANTS[2],
  },
  {
    id: "vm-0208",
    name: "win-build-agent",
    tenant_id: DEMO_TENANTS[1].id,
    host_id: "host-03",
    image_id: "windows-2022",
    vcpu: 4,
    ram_gb: 12,
    status: "running",
    created_at: "2026-12-23T09:28:00.000Z",
    terminated_at: null,
    image: SYSTEM.osImages[3],
    tenant: DEMO_TENANTS[1],
  },
];

export function demoEvents(): VmEvent[] {
  const ago = (hours: number) => new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
  return [
    { id: 14, vm_id: "vm-0214", tenant_id: DEMO_TENANTS[0].id, actor_id: null, action: "started", host_id: "host-01", from_host_id: null, to_host_id: null, occurred_at: ago(8), metadata: {} },
    { id: 13, vm_id: "vm-0213", tenant_id: DEMO_TENANTS[1].id, actor_id: null, action: "migrated", host_id: "host-01", from_host_id: "host-03", to_host_id: "host-01", occurred_at: ago(11), metadata: {} },
    { id: 12, vm_id: "vm-0212", tenant_id: DEMO_TENANTS[2].id, actor_id: null, action: "stopped", host_id: "host-02", from_host_id: null, to_host_id: null, occurred_at: ago(12), metadata: {} },
    { id: 11, vm_id: "vm-0212", tenant_id: DEMO_TENANTS[2].id, actor_id: null, action: "started", host_id: "host-02", from_host_id: null, to_host_id: null, occurred_at: ago(25), metadata: {} },
    { id: 10, vm_id: "vm-0208", tenant_id: DEMO_TENANTS[1].id, actor_id: null, action: "started", host_id: "host-03", from_host_id: null, to_host_id: null, occurred_at: ago(30), metadata: {} },
  ];
}

export function demoHosts(): Host[] {
  return Array.from({ length: SYSTEM.hostCount }, (_, index) => {
    const id = `host-${String(index + 1).padStart(2, "0")}`;
    const running = DEMO_VMS.filter((vm) => vm.host_id === id && vm.status === "running");
    const usedVcpu = running.reduce((total, vm) => total + vm.vcpu, 0);
    const usedRam = running.reduce((total, vm) => total + vm.ram_gb, 0);
    return {
      id,
      name: `Nimbus host ${String(index + 1).padStart(2, "0")}`,
      physical_cores: SYSTEM.physicalCoresPerHost,
      ram_gb: SYSTEM.ramGbPerHost,
      cpu_overcommit: SYSTEM.cpuOvercommit,
      vcpu_capacity: VCPU_PER_HOST,
      used_vcpu: usedVcpu,
      free_vcpu: VCPU_PER_HOST - usedVcpu,
      used_ram_gb: usedRam,
      free_ram_gb: SYSTEM.ramGbPerHost - usedRam,
    };
  });
}

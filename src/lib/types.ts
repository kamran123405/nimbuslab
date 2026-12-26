export type VmStatus = "running" | "stopped" | "terminated";
export type UserRole = "tenant" | "admin";
export type PlacementPolicy = "best_fit" | "first_fit";

export type Host = {
  id: string;
  name: string;
  physical_cores: number;
  ram_gb: number;
  cpu_overcommit: number;
  vcpu_capacity: number;
  used_vcpu: number;
  free_vcpu: number;
  used_ram_gb: number;
  free_ram_gb: number;
};

export type Vm = {
  id: string;
  name: string;
  tenant_id: string;
  host_id: string;
  image_id: string;
  vcpu: number;
  ram_gb: number;
  status: VmStatus;
  created_at: string;
  terminated_at: string | null;
  image?: { id: string; name: string; family: string } | null;
  tenant?: { id: string; name: string; slug: string } | null;
};

export type Tenant = { id: string; name: string; slug: string };

export type VmEvent = {
  id: number;
  vm_id: string;
  tenant_id: string;
  actor_id: string | null;
  action: "created" | "started" | "stopped" | "terminated" | "migrated";
  host_id: string | null;
  from_host_id: string | null;
  to_host_id: string | null;
  occurred_at: string;
  metadata: Record<string, unknown>;
};

export type UserContext = {
  userId: string;
  email: string;
  role: UserRole;
  tenantIds: string[];
  tenantNames: string[];
};

export type BillingLine = {
  vmId: string;
  vmName: string;
  vcpu: number;
  ramGb: number;
  runningSeconds: number;
  cpuCost: number;
  ramCost: number;
  totalCost: number;
};

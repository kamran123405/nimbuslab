import { SYSTEM, VCPU_PER_HOST } from "@/lib/config";
import type { Host } from "@/lib/types";

export type RequestedResources = { vcpu: number; ramGb: number };

export function selectHost(hosts: Host[], requested: RequestedResources, policy: "best_fit" | "first_fit") {
  const fitting = hosts
    .filter((host) => host.free_vcpu >= requested.vcpu && host.free_ram_gb >= requested.ramGb)
    .sort((a, b) => a.id.localeCompare(b.id));
  if (policy === "first_fit") return fitting[0] ?? null;
  return (
    [...fitting].sort((a, b) => {
      const aScore = (a.free_vcpu - requested.vcpu) / a.vcpu_capacity + (a.free_ram_gb - requested.ramGb) / a.ram_gb;
      const bScore = (b.free_vcpu - requested.vcpu) / b.vcpu_capacity + (b.free_ram_gb - requested.ramGb) / b.ram_gb;
      return aScore - bScore || a.id.localeCompare(b.id);
    })[0] ?? null
  );
}

export function capacityReason(hosts: Host[], requested: RequestedResources) {
  if (!hosts.length) return "No hosts are available.";
  if (Math.max(...hosts.map((host) => host.free_ram_gb)) < requested.ramGb) {
    return `No host has ${requested.ramGb} GB free RAM.`;
  }
  if (Math.max(...hosts.map((host) => host.free_vcpu)) < requested.vcpu) {
    return `No host has ${requested.vcpu} vCPU free.`;
  }
  return `No single host has both ${requested.vcpu} vCPU and ${requested.ramGb} GB free.`;
}

export function capacitySummary(host: Pick<Host, "physical_cores" | "ram_gb" | "cpu_overcommit">) {
  return {
    vcpuCapacity: Math.floor(host.physical_cores * host.cpu_overcommit) || VCPU_PER_HOST,
    ramCapacity: host.ram_gb || SYSTEM.ramGbPerHost,
  };
}

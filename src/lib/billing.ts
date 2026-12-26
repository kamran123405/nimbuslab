import { SYSTEM } from "@/lib/config";
import type { BillingLine, Vm, VmEvent } from "@/lib/types";

export function calculateBilling(vms: Vm[], events: VmEvent[], now = Date.now()): BillingLine[] {
  const byVm = new Map<string, VmEvent[]>();
  for (const event of events) {
    const list = byVm.get(event.vm_id) ?? [];
    list.push(event);
    byVm.set(event.vm_id, list);
  }

  return vms.map((vm) => {
    const ordered = [...(byVm.get(vm.id) ?? [])].sort(
      (a, b) => Date.parse(a.occurred_at) - Date.parse(b.occurred_at) || a.id - b.id,
    );
    let startedAt: number | null = null;
    let runningMilliseconds = 0;
    for (const event of ordered) {
      const at = Date.parse(event.occurred_at);
      if (event.action === "started") startedAt = at;
      if ((event.action === "stopped" || event.action === "terminated") && startedAt !== null) {
        runningMilliseconds += Math.max(0, at - startedAt);
        startedAt = null;
      }
    }
    if (startedAt !== null) runningMilliseconds += Math.max(0, now - startedAt);
    const runningSeconds = Math.floor(runningMilliseconds / 1000);
    const hours = runningSeconds / 3600;
    const cpuCost = hours * vm.vcpu * SYSTEM.cpuRatePerHour;
    const ramCost = hours * vm.ram_gb * SYSTEM.ramRatePerGbHour;
    return {
      vmId: vm.id,
      vmName: vm.name,
      vcpu: vm.vcpu,
      ramGb: vm.ram_gb,
      runningSeconds,
      cpuCost,
      ramCost,
      totalCost: cpuCost + ramCost,
    };
  });
}

export const SYSTEM = {
  problem: 1,
  hostCount: 4,
  physicalCoresPerHost: 16,
  ramGbPerHost: 32,
  cpuOvercommit: 1.5,
  cpuRatePerHour: 3,
  ramRatePerGbHour: 0.5,
  defaultPlacementPolicy: "best_fit" as const,
  osImages: [
    { id: "ubuntu-2404", name: "Ubuntu Server 24.04 LTS", family: "Linux" },
    { id: "debian-12", name: "Debian 12", family: "Linux" },
    { id: "rocky-9", name: "Rocky Linux 9", family: "Linux" },
    { id: "windows-2022", name: "Windows Server 2022", family: "Windows" },
  ],
} as const;

export const VCPU_PER_HOST = Math.floor(
  SYSTEM.physicalCoresPerHost * SYSTEM.cpuOvercommit,
);

export function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

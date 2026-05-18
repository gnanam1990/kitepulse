import registryData from "@/public/registry.json";

interface RegistryEntry {
  name: string;
  website?: string;
  description?: string;
}

const registry: Record<string, RegistryEntry> = registryData.entries as Record<string, RegistryEntry>;

/** Look up a service name by address. Returns the name or a shortened address. */
export function getServiceName(address: string): string {
  const entry = registry[address.toLowerCase()];
  return entry?.name ?? address;
}

/** Check if an address has a registered name */
export function hasRegisteredName(address: string): boolean {
  return address.toLowerCase() in registry;
}

/** Get full registry entry for an address */
export function getRegistryEntry(address: string): RegistryEntry | null {
  return registry[address.toLowerCase()] ?? null;
}

/** Get all registered services */
export function getAllRegisteredServices(): (RegistryEntry & { address: string })[] {
  return Object.entries(registry).map(([address, entry]) => ({
    address,
    ...entry,
  }));
}

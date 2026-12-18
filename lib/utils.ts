import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function shorten(addr: string, n = 4): string {
  if (addr.length <= n * 2 + 2) return addr;
  return `${addr.slice(0, n + 2)}...${addr.slice(-n)}`;
}

export function formatRelativeTime(timestamp: number | string): string {
  const ts = typeof timestamp === "string" ? Number(timestamp) : timestamp;
  const now = Math.floor(Date.now() / 1000);
  const diff = now - ts;

  if (diff < 0) return "just now";
  if (diff < 5) return "just now";
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

export function formatUSDCE(value: string | bigint): string {
  const num = Number(BigInt(value.toString()) / BigInt(1e6));
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(2)}K`;
  return num.toFixed(2);
}

/**
 * USDC.e (raw 6dp) with cents kept: 100000 raw shows 0.10, where formatUSDCE
 * cuts to whole dollars first and shows 0.00. Ask money displays use this.
 */
export function formatUSDCECents(value: string | bigint): string {
  const raw = BigInt(value.toString());
  const unit = BigInt(1e6);
  const num = Number(raw / unit) + Number(raw % unit) / 1e6;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(2)}K`;
  return num.toFixed(2);
}

export function bipsToPercent(bips: number): string {
  return (bips / 100).toFixed(1) + "%";
}

export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

export function formatKite(wei: string | bigint): string {
  const num = Number(BigInt(wei.toString()) / BigInt(1e18));
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(2)}K`;
  return num.toLocaleString();
}

export async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Fallback
    const el = document.createElement("textarea");
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    document.body.removeChild(el);
  }
}

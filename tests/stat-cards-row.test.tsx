// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Aggregates } from "@/lib/queries";

// The dashboard's stat cards, fed fixed windows instead of KiteIndex.
const windows = vi.hoisted(() => ({
  current: null as unknown as Aggregates,
  previous: null as unknown as Aggregates | Error,
}));
vi.mock("@/lib/queries", () => ({
  get24hAggregates: async () => windows.current,
  get24hPrevious: async () => {
    if (windows.previous instanceof Error) throw windows.previous;
    return windows.previous;
  },
}));

import { StatCardsRow } from "@/components/home/stat-cards-row";

afterEach(cleanup);

const usdce = (dollars: number) => BigInt(Math.round(dollars * 1e6));
const agg = (volume: bigint, txCount = 4): Aggregates => ({ txCount, volume, agents: 2, services: 2 });

async function showCards() {
  render(await StatCardsRow());
  return (label: string) => screen.getByText(label).closest("[data-slot='card']") as HTMLElement;
}

describe("dashboard stat cards", () => {
  it("compares volume in raw units, so cents in the previous window are not a zero baseline", async () => {
    windows.current = agg(usdce(1.25));
    windows.previous = agg(usdce(0.5));
    const card = await showCards();
    // 1.25 vs 0.50 is +150%; whole dollars would read 1 vs 0 and show +100%.
    expect(card("USDC.e Volume / 24h").textContent).toContain("150.0%");
    expect(card("USDC.e Volume / 24h").textContent).not.toContain("100.0%");
  });

  it("shows no percentage when the previous window had no activity", async () => {
    windows.current = agg(usdce(5), 3);
    windows.previous = agg(BigInt(0), 0);
    const card = await showCards();
    for (const label of ["USDC.e Volume / 24h", "Transactions / 24h"]) {
      expect(card(label).textContent).not.toMatch(/\d+(\.\d+)?%/);
      expect(card(label).textContent).toContain("no prev 24h baseline");
    }
  });

  it("still shows the current window when the previous window cannot be read", async () => {
    windows.current = agg(usdce(5), 3);
    windows.previous = new Error("KiteIndex unavailable");
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const card = await showCards();
    // The outage is logged on the server, not silently treated as a quiet window.
    expect(logged).toHaveBeenCalledWith(expect.stringContaining("previous 24h window unavailable"));
    logged.mockRestore();
    expect(card("Transactions / 24h").textContent).toContain("3");
    expect(card("Transactions / 24h").textContent).not.toMatch(/\d+(\.\d+)?%/);
    expect(card("Transactions / 24h").textContent).toContain("no prev 24h baseline");
  });

  it("keeps a flat window at 0%", async () => {
    windows.current = agg(BigInt(0), 0);
    windows.previous = agg(BigInt(0), 0);
    const card = await showCards();
    expect(card("Transactions / 24h").textContent).toContain("0%");
  });
});

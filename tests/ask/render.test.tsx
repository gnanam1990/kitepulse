// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Renderer } from "@openuidev/react-lang";
import { buildFacts } from "@/lib/ask/facts";
import { AskFactsContext, askLibrary } from "@/lib/ask/library";
import { fallbackProgram } from "@/lib/ask/program";
import { loadSnapshot, type Snapshot } from "@/lib/ask/snapshot";

let snap: Snapshot;
beforeAll(() => {
  // Recharts measures its container; jsdom has no ResizeObserver.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  snap = loadSnapshot();
});
afterEach(cleanup);

function show(question: string, program?: string) {
  const facts = buildFacts(question, snap);
  const onAction = vi.fn();
  render(
    <AskFactsContext.Provider value={facts}>
      <Renderer
        response={program ?? fallbackProgram(facts)}
        library={askLibrary}
        isStreaming={false}
        onAction={onAction}
      />
    </AskFactsContext.Provider>,
  );
  return { facts, onAction };
}

describe("Ask screens in the browser", () => {
  it("shows the dashboard's stat cards with figures from the facts", () => {
    const { facts } = show("How busy is Kite right now compared with yesterday?");
    for (const stat of facts.stats) {
      const card = screen.getByText(stat.label).closest("[data-slot=card]") as HTMLElement;
      expect(within(card).getByText(stat.display)).toBeTruthy();
    }
  });

  it("shows the leaderboard, and its only action opens the leaderboard page", () => {
    const { facts, onAction } = show("Top 10 agents by spend this week");
    const rows = screen.getAllByRole("row");
    expect(rows.length).toBe(1 + facts.leaders[0].rows.length);
    expect(screen.getAllByText(facts.leaders[0].rows[0].amount).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /open the agents leaderboard/i }));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onAction.mock.calls[0][0]).toMatchObject({ type: "OpenPage", params: { pageId: "pg-agents" } });
  });

  it("shows the bridge as quiet, with no buttons that move funds", () => {
    show("How much came across the bridge today?");
    expect(screen.getByText(/no lucid bridge transfers/i)).toBeTruthy();
    const buttons = screen.getAllByRole("button").map((b) => b.textContent ?? "");
    expect(buttons.every((label) => /^open/i.test(label.trim()))).toBe(true);
  });

  it("renders a recorded model-shaped program", () => {
    const text = readFileSync(join(process.cwd(), "fixtures", "replay", "bridge-today.oui"), "utf8");
    const program = text.replace(/\r\n/g, "\n").split("\n").slice(1).join("\n");
    show("How much came across the bridge today?", program);
    expect(screen.getByText("Bridge flow today")).toBeTruthy();
    expect(screen.getByText("The bridge was quiet in this window.")).toBeTruthy();
  });

  it("says plainly when an address is not in the snapshot", () => {
    show("what did 0x0000000000000000000000000000000000000042 do?");
    expect(screen.getAllByText(/no usdc\.e transfers/i).length).toBeGreaterThan(0);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

import { AskPanel } from "@/components/ask/ask-panel";
import { AskBar } from "@/components/home/ask-bar";

// External /ask?q= links must not spend a visitor's quota on their own.
const fetchSpy = vi.fn(async () => new Response("", { status: 200, headers: { "content-type": "text/event-stream" } }));
const settle = () => act(() => new Promise((r) => setTimeout(r, 20)));

beforeEach(() => {
  push.mockReset();
  fetchSpy.mockClear();
  sessionStorage.clear();
  vi.stubGlobal("fetch", fetchSpy);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AskPanel auto-ask", () => {
  it("prefills a question from an outside link but waits for a click", async () => {
    render(<AskPanel initialQuestion="Top 10 agents by spend this week" />);
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect((screen.getByLabelText("Your question") as HTMLInputElement).value).toBe("Top 10 agents by spend this week");
  });

  it("asks at once when the question came from KitePulse's own ask bar", async () => {
    render(<AskBar />);
    fireEvent.change(screen.getByLabelText("Ask a question about Kite Mainnet"), {
      target: { value: "Top 10 agents by spend this week" },
    });
    fireEvent.submit(screen.getByRole("form", { name: "Ask Kite Mainnet" }));
    expect(push).toHaveBeenCalledWith(`/ask?q=${encodeURIComponent("Top 10 agents by spend this week")}`);
    cleanup();

    render(<AskPanel initialQuestion="Top 10 agents by spend this week" />);
    await settle();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("asks exactly once under StrictMode's mount, unmount and mount", async () => {
    render(<AskBar />);
    fireEvent.change(screen.getByLabelText("Ask a question about Kite Mainnet"), { target: { value: "latest transfers" } });
    fireEvent.submit(screen.getByRole("form", { name: "Ask Kite Mainnet" }));
    cleanup();

    render(
      <StrictMode>
        <AskPanel initialQuestion="latest transfers" />
      </StrictMode>,
    );
    await settle();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("does not reuse the ask bar's mark for a different question", async () => {
    render(<AskBar />);
    fireEvent.change(screen.getByLabelText("Ask a question about Kite Mainnet"), { target: { value: "latest transfers" } });
    fireEvent.submit(screen.getByRole("form", { name: "Ask Kite Mainnet" }));
    cleanup();

    render(<AskPanel initialQuestion="Top 10 agents by spend this week" />);
    await settle();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe("AskBar truncation", () => {
  it("never pushes a split surrogate pair", () => {
    render(<AskBar />);
    fireEvent.change(screen.getByLabelText("Ask a question about Kite Mainnet"), {
      target: { value: `${"a".repeat(499)}😀` },
    });
    fireEvent.submit(screen.getByRole("form", { name: "Ask Kite Mainnet" }));
    expect(push).toHaveBeenCalledTimes(1);
  });
});

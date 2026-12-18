import type { AskFacts, AskMode, ReplayReason } from "./types";

/*
 * Reads POST /api/ask (server-sent events over a POST, so EventSource
 * cannot be used). Every program the server streams has already passed
 * validation.
 */

export type AskEvent =
  | { event: "facts"; data: { facts: AskFacts; mode: AskMode; reason?: ReplayReason; digest: string } }
  | { event: "delta"; data: { text: string } }
  | { event: "done"; data: { program: string; mode: AskMode; reason?: ReplayReason } };

export class AskError extends Error {
  constructor(readonly status: number) {
    super(`ask failed with status ${status}`);
  }
}

function parseBlock(block: string): AskEvent | null {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
  }
  if (!data.length || !["facts", "delta", "done"].includes(event)) return null;
  return { event, data: JSON.parse(data.join("\n")) } as AskEvent;
}

export async function askStream(
  question: string,
  onEvent: (event: AskEvent) => void,
  signal: AbortSignal,
): Promise<void> {
  const res = await fetch("/api/ask", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question }),
    cache: "no-store",
    signal,
  });
  if (!res.ok || !res.body) throw new AskError(res.status);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, "\n");
    const blocks = buffer.split("\n\n");
    buffer = done ? "" : (blocks.pop() ?? "");
    for (const block of blocks) {
      const event = parseBlock(block);
      if (event) onEvent(event);
    }
    if (done) return;
  }
}

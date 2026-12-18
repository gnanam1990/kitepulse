import { createHash } from "node:crypto";
import { buildFacts } from "./facts";
import { ProviderError, type LiveModel } from "./live";
import { extractProgram, fallbackProgram, modelInput, systemPrompt, validateProgram } from "./program";
import type { Snapshot } from "./snapshot";
import type { AskFacts, AskMode, ReplayReason } from "./types";

/*
 * One Ask: build the facts with KitePulse code, let the model pick the
 * components (at most one call), validate its program against the facts,
 * and fall back to the code-built screen when there is no key, the budget
 * is spent, the provider fails or the program breaks a rule.
 */

export interface AskResult {
  mode: AskMode;
  reason?: ReplayReason;
  program: string;
  facts: AskFacts;
  /** First 16 hex characters of SHA-256 over the facts payload. */
  digest: string;
}

export interface AskDeps {
  snapshot: Snapshot;
  live?: LiveModel;
  /** Returns false when the global model-call budget is spent. */
  budget?: () => boolean | Promise<boolean>;
  signal?: AbortSignal;
}

export function factsDigest(facts: AskFacts): string {
  return createHash("sha256").update(JSON.stringify(facts)).digest("hex").slice(0, 16);
}

export async function runAsk(question: string, deps: AskDeps): Promise<AskResult> {
  const facts = buildFacts(question, deps.snapshot);
  const digest = factsDigest(facts);
  const replay = (reason: ReplayReason): AskResult => ({
    mode: "replay",
    reason,
    program: fallbackProgram(facts),
    facts,
    digest,
  });
  if (!deps.live) return replay("no_key");
  if (deps.budget && !(await deps.budget())) return replay("busy");
  let program: string;
  try {
    program = extractProgram(await deps.live(systemPrompt(), modelInput(question, facts), deps.signal));
  } catch (error) {
    // Only the short reason: never headers, keys or the provider's body.
    const reason = error instanceof ProviderError ? error.message : error instanceof Error ? error.name : "unknown";
    console.warn(`Ask live model unavailable, replaying: ${reason}`);
    return replay("provider_unavailable");
  }
  return validateProgram(program, facts).ok ? { mode: "live", program, facts, digest } : replay("invalid_output");
}

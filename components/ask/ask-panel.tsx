"use client";

import "@/lib/ask/privateRenderer";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Renderer, type ActionEvent } from "@openuidev/react-lang";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AskFactsContext, askLibrary } from "@/lib/ask/library";
import { clampQuestion, takeAutoAsk } from "@/lib/ask/question";
import { AskError, askStream } from "@/lib/ask/stream";
import type { AskFacts, AskMode, ReplayReason } from "@/lib/ask/types";

/*
 * The Ask panel. OpenUI picks and orders the components; KitePulse code
 * supplies every number. The only thing a generated screen can do is open
 * an existing KitePulse page.
 */

export const SUGGESTIONS = [
  "How busy is Kite right now compared with yesterday?",
  "Top 10 agents by spend this week",
  "How much came across the bridge today?",
  "Which services earned the most this week?",
  "Show the transaction trend this week",
] as const;

const REASON_LABEL: Record<ReplayReason, string> = {
  no_key: "no model key",
  provider_unavailable: "model unavailable",
  invalid_output: "model output rejected",
  busy: "model busy",
};

interface Answer {
  facts: AskFacts;
  mode: AskMode;
  reason?: ReplayReason;
  digest: string;
}

const utc = (iso: string) => `${iso.slice(0, 16).replace("T", " ")} UTC`;

function modeLabel(answer: Answer): string {
  if (answer.mode === "live") return "Live model · it chose the layout and wrote the titles";
  return `Replay · code-built screen (${REASON_LABEL[answer.reason ?? "no_key"]})`;
}

function SnapshotNote({ facts }: { facts: AskFacts }) {
  const { snapshot } = facts;
  return (
    <p className="text-xs text-muted-foreground">
      Not live: no KiteIndex is serving, so these are real Kite Mainnet USDC.e transfers recorded from the public RPC
      (checked {utc(snapshot.capturedAt)}).
      {snapshot.usdcePaused
        ? ` The USDC.e contract has been paused since ${
            snapshot.usdcePausedAt ? utc(snapshot.usdcePausedAt) : "the snapshot"
          }, so the snapshot ends at its last transfer.`
        : ""}
    </p>
  );
}

export function AskPanel({ initialQuestion }: { initialQuestion?: string }) {
  const router = useRouter();
  const [question, setQuestion] = useState(initialQuestion ?? "");
  const [asked, setAsked] = useState<string | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [program, setProgram] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const ask = useCallback(async (text: string) => {
    const q = clampQuestion(text);
    if (!q) return;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    // Keep the URL shareable without remounting the page (it is keyed on ?q=).
    window.history.replaceState(null, "", `/ask?q=${encodeURIComponent(q)}`);
    setAsked(q);
    setAnswer(null);
    setProgram("");
    setDone(false);
    setError(null);
    let finished = false;
    try {
      await askStream(
        q,
        (e) => {
          if (e.event === "facts") setAnswer(e.data);
          else if (e.event === "delta") setProgram((p) => p + e.data.text);
          else {
            finished = true;
            setProgram(e.data.program);
            setDone(true);
          }
        },
        controller.signal,
      );
      if (!finished && !controller.signal.aborted) setError("The answer was cut off. Try again.");
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(
        e instanceof AskError && e.status === 429
          ? "Too many questions. Wait a minute and ask again."
          : "Couldn't build an answer. Try again.",
      );
    }
  }, []);

  // A question from the link is only filled in, unless KitePulse's own ask
  // bar sent it (an outside link must not spend the visitor's quota). Then it
  // is asked once per mount, after the effect: under StrictMode's
  // mount/unmount/mount the first timer is cleared before it fires (and
  // before it uses up the mark), so exactly one request goes out.
  useEffect(() => {
    if (!initialQuestion) return;
    const timer = setTimeout(() => {
      if (takeAutoAsk(initialQuestion)) void ask(initialQuestion);
    }, 0);
    return () => {
      clearTimeout(timer);
      abort.current?.abort();
    };
  }, [ask, initialQuestion]);

  useEffect(() => () => abort.current?.abort(), []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void ask(question);
  }

  /** Actions work only on the finished screen, and they only navigate to a page from the facts. */
  function onAction(event: ActionEvent) {
    if (!done || !answer || event.type !== "OpenPage") return;
    const id = (event.params as Record<string, unknown> | undefined)?.pageId;
    const page = answer.facts.pages.find((p) => p.id === id);
    if (page && page.href.startsWith("/") && !page.href.startsWith("//")) router.push(page.href);
  }

  const streaming = asked !== null && !done && error === null;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Ask Kite Mainnet</CardTitle>
          <p className="text-sm text-muted-foreground">
            OpenUI picks the screen. KitePulse code computes every number. Nothing here signs, sends or bridges.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <form className="flex flex-col gap-2 sm:flex-row" onSubmit={onSubmit}>
            <label htmlFor="ask-question" className="sr-only">
              Your question
            </label>
            <Input
              id="ask-question"
              placeholder="Ask about activity, top agents, the bridge or an address"
              maxLength={500}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <Button type="submit" disabled={!question.trim() || streaming}>
              Ask
            </Button>
          </form>
          <div className="flex flex-wrap gap-2" aria-label="Example questions">
            {SUGGESTIONS.map((s) => (
              <Button
                key={s}
                type="button"
                variant="outline"
                size="sm"
                disabled={streaming}
                onClick={() => {
                  setQuestion(s);
                  void ask(s);
                }}
              >
                {s}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {error ? (
        <p role="alert" className="text-sm text-red-500">
          {error}
        </p>
      ) : null}

      {asked && !error ? (
        <div className="space-y-3" aria-live="polite" aria-busy={streaming}>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">You asked: “{asked}”</span>
            {answer ? (
              <Badge variant={answer.mode === "live" ? "default" : "secondary"}>{modeLabel(answer)}</Badge>
            ) : null}
            {answer ? (
              <Badge variant="outline" className="font-mono">
                Kite Mainnet snapshot · as of {utc(new Date(answer.facts.snapshot.asOf * 1000).toISOString())}
              </Badge>
            ) : null}
          </div>
          {answer ? <SnapshotNote facts={answer.facts} /> : null}
          <div data-testid="ask-answer">
            {!answer ? <p className="text-sm text-muted-foreground">Building your answer…</p> : null}
            {answer && program ? (
              <AskFactsContext.Provider value={answer.facts}>
                <Renderer response={program} library={askLibrary} isStreaming={streaming} onAction={onAction} />
              </AskFactsContext.Provider>
            ) : null}
          </div>
          {done ? (
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer">View OpenUI Lang</summary>
              <pre className="mt-2 overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-3 font-mono">{program}</pre>
            </details>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

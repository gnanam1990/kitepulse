"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clampQuestion, markAutoAsk } from "@/lib/ask/question";

/** The home page's ask bar: it opens /ask with the question, where the answer is built. */
export function AskBar() {
  const router = useRouter();
  const [question, setQuestion] = useState("");

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const q = clampQuestion(question);
    if (!q) return;
    markAutoAsk(q);
    router.push(`/ask?q=${encodeURIComponent(q)}`);
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-xl gap-2" aria-label="Ask Kite Mainnet">
      <label htmlFor="home-ask" className="sr-only">
        Ask a question about Kite Mainnet
      </label>
      <Input
        id="home-ask"
        placeholder="Ask Kite: How busy is it compared with yesterday?"
        maxLength={500}
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
      />
      <Button type="submit" disabled={!question.trim()}>
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        Ask
      </Button>
    </form>
  );
}

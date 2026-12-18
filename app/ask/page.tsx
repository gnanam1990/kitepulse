import { AskPanel } from "@/components/ask/ask-panel";
import { clampQuestion } from "@/lib/ask/question";

export const metadata = {
  title: "Ask — KitePulse",
  description: "Ask a question about Kite Mainnet and get a screen built from KitePulse components",
};

interface PageProps {
  searchParams: Promise<{ q?: string | string[] }>;
}

export default async function AskPage({ searchParams }: PageProps) {
  const { q } = await searchParams;
  const question = clampQuestion((Array.isArray(q) ? q[0] : q) ?? "") || undefined;

  return (
    <div className="container max-w-screen-2xl py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Ask</h1>
        <p className="text-muted-foreground mt-1">
          A question in, a KitePulse screen out. Read-only: it can open pages, nothing more.
        </p>
      </div>
      <AskPanel key={question ?? ""} initialQuestion={question} />
    </div>
  );
}

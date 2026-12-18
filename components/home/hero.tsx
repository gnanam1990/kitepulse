import { AskBar } from "./ask-bar";

export function Hero() {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Kite Mainnet Pulse</h1>
          <p className="text-muted-foreground mt-1">
            Real-time activity across Kite&apos;s agentic economy
          </p>
        </div>
        <UpdatedTimestamp />
      </div>
      <AskBar />
    </div>
  );
}

function UpdatedTimestamp() {
  return (
    <div className="text-xs text-muted-foreground font-mono">
      Updated <span id="last-updated">0s</span> ago
    </div>
  );
}

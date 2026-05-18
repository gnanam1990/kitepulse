import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "About — KitePulse",
  description: "What KitePulse is, who built it, and what it's powered by",
};

export default function AboutPage() {
  return (
    <div className="container max-w-screen-2xl py-6 space-y-8 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">About KitePulse</h1>
      </div>

      <div className="prose prose-neutral dark:prose-invert max-w-none space-y-4">
        <p>
          KitePulse is a real-time public dashboard showing every transaction, transfer, bridge, and
          staking event on Kite Mainnet — with leaderboards, agent rankings, and a live activity feed.
          If Etherscan is the explorer for Ethereum, KitePulse is the explorer-plus-pulse-of-life for
          Kite&apos;s agentic economy.
        </p>
        <p>
          Built by{" "}
          <a href="https://twitter.com/0x_art" target="_blank" rel="noopener noreferrer" className="underline">
            Gnanam
          </a>{" "}
          (
          <a href="https://github.com/gnanam1990" target="_blank" rel="noopener noreferrer" className="underline">
            @gnanam1990
          </a>{" "}
          on GitHub). KitePulse is community-built and not affiliated with the Kite Foundation.
        </p>
        <p>
          Powered by{" "}
          <a href="https://github.com/gnanam1990/kiteindex" target="_blank" rel="noopener noreferrer" className="underline">
            KiteIndex
          </a>
          , the GraphQL indexer that indexes USDC.e transfers, Lucid bridge events, and Kite staking
          activity.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">KiteIndex</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              The GraphQL indexer that powers KitePulse. Indexes on-chain events into a queryable API.
            </p>
            <a
              href="https://github.com/gnanam1990/kiteindex"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm underline text-primary"
            >
              github.com/gnanam1990/kiteindex
            </a>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">KiteWallet</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">
              Wallet viewer for individual addresses on Kite. Check balances and transaction history.
            </p>
            <a
              href="https://github.com/gnanam1990/kitewallet"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm underline text-primary"
            >
              github.com/gnanam1990/kitewallet
            </a>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Open Source</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-muted-foreground">
            KitePulse is MIT-licensed. The source code is available on{" "}
            <a href="https://github.com/gnanam1990/kitepulse" target="_blank" rel="noopener noreferrer" className="underline text-primary">
              GitHub
            </a>
            . Issues and feature requests are welcome.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">FAQ</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h3 className="font-medium mb-1">Why no agent passport activity yet?</h3>
            <p className="text-sm text-muted-foreground">
              Kite Agent Passport contract events are not yet indexed by KiteIndex. This will be added
              in a future version once the canonical passport contract addresses are published.
            </p>
          </div>
          <div>
            <h3 className="font-medium mb-1">When will you support custom contracts?</h3>
            <p className="text-sm text-muted-foreground">
              v0.1 focuses on the three contract types KiteIndex already indexes: USDC.e transfers,
              Lucid bridge events, and Kite staking. Custom contract support depends on KiteIndex
              adding configurable indexing.
            </p>
          </div>
          <div>
            <h3 className="font-medium mb-1">Is this affiliated with the Kite Foundation?</h3>
            <p className="text-sm text-muted-foreground">
              No. KitePulse is a community-built project. It is not officially endorsed by or
              connected to the Kite Foundation.
            </p>
          </div>
          <div>
            <h3 className="font-medium mb-1">How often does the data update?</h3>
            <p className="text-sm text-muted-foreground">
              The live feed on the home page refreshes every 5 seconds. Sparkline charts refresh
              every 60 seconds. Detail pages fetch fresh data on each page load.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

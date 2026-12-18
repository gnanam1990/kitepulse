"use client";

import { createLibrary, defineComponent, useTriggerAction } from "@openuidev/react-lang";
import { createContext, useContext } from "react";
import { HistoricalChartClient } from "@/components/home/historical-chart-client";
import { Sparkline as SparklineChart } from "@/components/home/sparkline";
import { StatCard } from "@/components/home/stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatNumber, shorten } from "@/lib/utils";
import {
  ASK_ACTIONS,
  bridgeFlowProps,
  DESCRIPTIONS,
  entityCardProps,
  leaderTableProps,
  noteProps,
  screenProps,
  sparklineProps,
  statCardsProps,
  transferFeedProps,
  trendChartProps,
} from "./spec";
import type { AskFacts, SeriesFact } from "./types";

/*
 * The Ask components with real renderers. Generated programs carry only
 * ids; every figure below comes from the facts the server computed with
 * KitePulse code. Wherever the dashboard has a component, it is reused.
 */

export const AskFactsContext = createContext<AskFacts | null>(null);

const useFacts = () => useContext(AskFactsContext);

function utc(ts: number): string {
  return `${new Date(ts * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function Missing({ what }: { what: string }) {
  return (
    <p role="note" className="rounded-lg border p-4 text-sm text-muted-foreground">
      This {what} is not in the facts for this question.
    </p>
  );
}

function Address({ address, name }: { address: string; name: string | null }) {
  return name ? (
    <span className="font-medium" title={address}>
      {name}
    </span>
  ) : (
    <span className="font-mono text-sm" title={address}>
      {shorten(address)}
    </span>
  );
}

/** Navigation only: the label comes from the page fact, the action from the validated program. */
function OpenButton({ pageId, action }: { pageId: string | null; action: unknown }) {
  const trigger = useTriggerAction();
  const page = useFacts()?.pages.find((p) => p.id === pageId);
  if (!action || !page) return null;
  return (
    <Button variant="outline" size="sm" onClick={() => trigger("OpenPage", undefined, action as never)}>
      {page.label}
    </Button>
  );
}

const Screen = defineComponent({
  name: "Screen",
  description: DESCRIPTIONS.Screen,
  props: screenProps,
  component: function ScreenView({ props, renderNode }) {
    return (
      <section aria-label={props.title} className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">{props.title}</h2>
        {renderNode(props.blocks)}
      </section>
    );
  },
});

const Note = defineComponent({
  name: "Note",
  description: DESCRIPTIONS.Note,
  props: noteProps,
  component: function NoteView({ props }) {
    const edge =
      props.tone === "warn" ? "border-l-amber-500" : props.tone === "ok" ? "border-l-green-500" : "border-l-primary";
    return <p className={`rounded-lg border border-l-4 ${edge} bg-card p-3 text-sm`}>{props.text}</p>;
  },
});

const StatCards = defineComponent({
  name: "StatCards",
  description: DESCRIPTIONS.StatCards,
  props: statCardsProps,
  component: function StatCardsView({ props }) {
    const facts = useFacts();
    const stats = props.statIds.map((id) => facts?.stats.find((s) => s.id === id));
    if (stats.some((s) => !s)) return <Missing what="stat" />;
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <StatCard
            key={s!.id}
            label={s!.label}
            value={s!.value}
            deltaPercent={s!.deltaPercent}
            formattedValue={s!.display}
          />
        ))}
      </div>
    );
  },
});

function useSeries(id: string): SeriesFact | undefined {
  return useFacts()?.series.find((s) => s.id === id);
}

const TrendChart = defineComponent({
  name: "TrendChart",
  description: DESCRIPTIONS.TrendChart,
  props: trendChartProps,
  component: function TrendChartView({ props }) {
    const series = useSeries(props.seriesId);
    if (!series) return <Missing what="series" />;
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium text-muted-foreground">{series.label}</CardTitle>
        </CardHeader>
        <CardContent>
          <HistoricalChartClient
            data={series.points.map((p) => ({ day: p.label, value: p.value }))}
            color="var(--primary)"
            label={series.label}
          />
        </CardContent>
      </Card>
    );
  },
});

const Sparkline = defineComponent({
  name: "Sparkline",
  description: DESCRIPTIONS.Sparkline,
  props: sparklineProps,
  component: function SparklineView({ props }) {
    const series = useSeries(props.seriesId);
    if (!series) return <Missing what="series" />;
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs font-medium text-muted-foreground">{series.label}</CardTitle>
        </CardHeader>
        <CardContent>
          <SparklineChart data={series.points.map((p) => ({ hour: p.at, value: p.value }))} label={series.label} />
        </CardContent>
      </Card>
    );
  },
});

const LeaderTable = defineComponent({
  name: "LeaderTable",
  description: DESCRIPTIONS.LeaderTable,
  props: leaderTableProps,
  component: function LeaderTableView({ props }) {
    const leaders = useFacts()?.leaders.find((l) => l.id === props.leadersId);
    if (!leaders) return <Missing what="leaderboard" />;
    const agents = leaders.kind === "agents";
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
          <CardTitle className="text-sm font-medium">{leaders.label}</CardTitle>
          <OpenButton pageId={leaders.pageId} action={props.onOpen} />
        </CardHeader>
        <CardContent>
          {leaders.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No {leaders.kind} in this window of the snapshot.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>{agents ? "Agent" : "Service"}</TableHead>
                  <TableHead className="text-right">{agents ? "Spent" : "Revenue"}</TableHead>
                  <TableHead className="text-right">Transfers</TableHead>
                  <TableHead className="text-right">{agents ? "Services used" : "Unique payers"}</TableHead>
                  <TableHead className="text-right">Last active</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaders.rows.map((r) => (
                  <TableRow key={r.address}>
                    <TableCell className="font-mono text-muted-foreground">{r.rank}</TableCell>
                    <TableCell>
                      <Address address={r.address} name={r.name} />
                    </TableCell>
                    <TableCell className="text-right font-mono">{r.amount}</TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(r.txCount)}</TableCell>
                    <TableCell className="text-right font-mono">{formatNumber(r.reach)}</TableCell>
                    <TableCell className="text-right text-xs text-muted-foreground">{utc(r.lastActive)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    );
  },
});

const TransferFeed = defineComponent({
  name: "TransferFeed",
  description: DESCRIPTIONS.TransferFeed,
  props: transferFeedProps,
  component: function TransferFeedView({ props }) {
    const feed = useFacts()?.feed;
    if (!feed || feed.id !== props.feedId) return <Missing what="feed" />;
    return (
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">{feed.label}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y text-sm">
            {feed.rows.map((r, i) => (
              <li key={`${r.hash ?? "row"}-${i}`} className="flex flex-wrap items-center gap-2 py-2">
                <Address address={r.from} name={null} />
                <span aria-hidden="true">→</span>
                <Address address={r.to} name={null} />
                <span className="font-mono">{r.amount}</span>
                <span className="ml-auto text-xs text-muted-foreground">{utc(r.at)}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    );
  },
});

const BridgeFlow = defineComponent({
  name: "BridgeFlow",
  description: DESCRIPTIONS.BridgeFlow,
  props: bridgeFlowProps,
  component: function BridgeFlowView({ props }) {
    const bridge = useFacts()?.bridge;
    if (!bridge || bridge.id !== props.bridgeId) return <Missing what="bridge flow" />;
    const sides = [
      { label: "Into Kite", count: bridge.inCount, volume: bridge.volumeIn },
      { label: "Out of Kite", count: bridge.outCount, volume: bridge.volumeOut },
    ];
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
          <CardTitle className="text-sm font-medium">{bridge.label}</CardTitle>
          <OpenButton pageId={bridge.pageId} action={props.onOpen} />
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          {sides.map((s) => (
            <div key={s.label}>
              <div className="text-xs text-muted-foreground">{s.label}</div>
              <div className="text-2xl font-bold font-mono">{s.volume}</div>
              <div className="text-xs text-muted-foreground">{formatNumber(s.count)} transfers</div>
            </div>
          ))}
        </CardContent>
      </Card>
    );
  },
});

const EntityCard = defineComponent({
  name: "EntityCard",
  description: DESCRIPTIONS.EntityCard,
  props: entityCardProps,
  component: function EntityCardView({ props }) {
    const entity = useFacts()?.entities.find((e) => e.id === props.entityId);
    if (!entity) return <Missing what="address" />;
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
          <CardTitle className="break-all font-mono text-sm">{entity.address}</CardTitle>
          <OpenButton pageId={entity.pageId} action={props.onOpen} />
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p className="text-muted-foreground">{entity.name ?? "Not in the KitePulse service registry."}</p>
          {!entity.seen ? <p>No USDC.e transfers from or to this address in the snapshot window.</p> : null}
          {entity.asAgent ? (
            <div>
              <div className="text-xs text-muted-foreground">As an agent (payer)</div>
              <div className="font-mono">
                {entity.asAgent.spent} over {formatNumber(entity.asAgent.txCount)} transfers to{" "}
                {formatNumber(entity.asAgent.servicesUsed)} services, last {utc(entity.asAgent.lastActive)}
              </div>
            </div>
          ) : null}
          {entity.asService ? (
            <div>
              <div className="text-xs text-muted-foreground">As a service (earner)</div>
              <div className="font-mono">
                {entity.asService.revenue} from {formatNumber(entity.asService.uniquePayers)} payers over{" "}
                {formatNumber(entity.asService.txCount)} transfers, last {utc(entity.asService.lastPaid)}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    );
  },
});

export const askLibrary = createLibrary({
  root: "Screen",
  components: [Screen, Note, StatCards, TrendChart, Sparkline, LeaderTable, TransferFeed, BridgeFlow, EntityCard],
  actions: ASK_ACTIONS,
});

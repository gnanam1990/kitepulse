import { action, createLibrary, defineAction, defineComponent } from "@openuidev/lang-core";
import { z } from "zod";

/*
 * The Ask screen vocabulary, without renderers. The server (prompt, parser,
 * validator) and the browser (library.tsx) share these schemas, so the
 * model, the validator and the page agree on one set of components.
 *
 * Components take ids from the request's facts, never figures. The browser
 * looks every figure up by id in facts computed by KitePulse code.
 */

export const NOTE_TONES = ["info", "warn", "ok"] as const;

/** The only action: open an existing KitePulse page. It never signs, sends or writes. */
export const openPageAction = defineAction({
  name: "OpenPage",
  description: "Open an existing KitePulse page (leaderboard, bridges or a profile). Navigation only.",
  params: z.object({
    pageId: z.string().describe("A page id from the request"),
  }),
});

export const ASK_ACTIONS = [openPageAction];

const ref = (what: string) => z.string().describe(`A ${what} id from the request`);
const openPage = () => action().optional().describe("@OpenPage with this block's own page id");

export const noteProps = z.object({
  text: z.string().describe("One plain sentence, at most 160 characters, no digits, names, links or advice"),
  tone: z.enum(NOTE_TONES).optional().describe("info, warn or ok"),
});
export const statCardsProps = z.object({
  statIds: z.array(z.string()).describe("One to four stat ids, in the order to show them"),
});
export const trendChartProps = z.object({ seriesId: ref("series") });
export const sparklineProps = z.object({ seriesId: ref("series") });
export const leaderTableProps = z.object({ leadersId: ref("leaderboard"), onOpen: openPage() });
export const transferFeedProps = z.object({ feedId: ref("feed") });
export const bridgeFlowProps = z.object({ bridgeId: ref("bridge"), onOpen: openPage() });
export const entityCardProps = z.object({ entityId: ref("entity"), onOpen: openPage() });

export const DESCRIPTIONS = {
  Screen: "The single root. A short title and one to five blocks in reading order.",
  Note: "A short sentence of context. Never repeats figures and never gives advice.",
  StatCards: "Headline numbers for the last 24 hours with the change against the 24 hours before.",
  TrendChart: "A labelled area chart of one series over hours or days.",
  Sparkline: "A compact line of one series, for a quick shape next to other blocks.",
  LeaderTable: "A ranked table of agents (payers) or services (earners).",
  TransferFeed: "The newest USDC.e transfers with sender, receiver, amount and time.",
  BridgeFlow: "Lucid bridge flow into and out of Kite: counts and volumes each way.",
  EntityCard: "One address: what it paid as an agent and what it earned as a service.",
} as const;

const NoteSpec = defineComponent({ name: "Note", description: DESCRIPTIONS.Note, props: noteProps, component: null });
const StatCardsSpec = defineComponent({ name: "StatCards", description: DESCRIPTIONS.StatCards, props: statCardsProps, component: null });
const TrendChartSpec = defineComponent({ name: "TrendChart", description: DESCRIPTIONS.TrendChart, props: trendChartProps, component: null });
const SparklineSpec = defineComponent({ name: "Sparkline", description: DESCRIPTIONS.Sparkline, props: sparklineProps, component: null });
const LeaderTableSpec = defineComponent({ name: "LeaderTable", description: DESCRIPTIONS.LeaderTable, props: leaderTableProps, component: null });
const TransferFeedSpec = defineComponent({ name: "TransferFeed", description: DESCRIPTIONS.TransferFeed, props: transferFeedProps, component: null });
const BridgeFlowSpec = defineComponent({ name: "BridgeFlow", description: DESCRIPTIONS.BridgeFlow, props: bridgeFlowProps, component: null });
const EntityCardSpec = defineComponent({ name: "EntityCard", description: DESCRIPTIONS.EntityCard, props: entityCardProps, component: null });

export const screenProps = z.object({
  title: z.string().describe("Short heading, at most 80 characters, no digits"),
  blocks: z
    .array(
      z.union([
        NoteSpec.ref,
        StatCardsSpec.ref,
        TrendChartSpec.ref,
        SparklineSpec.ref,
        LeaderTableSpec.ref,
        TransferFeedSpec.ref,
        BridgeFlowSpec.ref,
        EntityCardSpec.ref,
      ]),
    )
    .describe("One to five blocks in reading order, the block that answers the question first"),
});

const ScreenSpec = defineComponent({ name: "Screen", description: DESCRIPTIONS.Screen, props: screenProps, component: null });

export const COMPONENT_NAMES = [
  "Screen",
  "Note",
  "StatCards",
  "TrendChart",
  "Sparkline",
  "LeaderTable",
  "TransferFeed",
  "BridgeFlow",
  "EntityCard",
] as const;
export type ComponentName = (typeof COMPONENT_NAMES)[number];

/** Renderer-free library: prompt generation and the JSON schema for the parser. */
export const askSpec = createLibrary({
  root: "Screen",
  components: [
    ScreenSpec,
    NoteSpec,
    StatCardsSpec,
    TrendChartSpec,
    SparklineSpec,
    LeaderTableSpec,
    TransferFeedSpec,
    BridgeFlowSpec,
    EntityCardSpec,
  ],
  actions: ASK_ACTIONS,
});

import { describe, expect, it } from "vitest";
import {
  askSpec,
  bridgeFlowProps,
  COMPONENT_NAMES,
  entityCardProps,
  leaderTableProps,
  noteProps,
  screenProps,
  sparklineProps,
  statCardsProps,
  transferFeedProps,
  trendChartProps,
} from "@/lib/ask/spec";

describe("Ask component schemas", () => {
  it("lists every component of the plan, with Screen as root", () => {
    expect([...COMPONENT_NAMES].sort()).toEqual(
      ["BridgeFlow", "EntityCard", "LeaderTable", "Note", "Screen", "Sparkline", "StatCards", "TransferFeed", "TrendChart"].sort(),
    );
    expect(JSON.stringify(askSpec.toJSONSchema())).toContain("TransferFeed");
  });

  it("accepts references and rejects figures or missing references", () => {
    expect(statCardsProps.safeParse({ statIds: ["st-tx", "st-volume"] }).success).toBe(true);
    expect(statCardsProps.safeParse({ statIds: "st-tx" }).success).toBe(false);
    expect(trendChartProps.safeParse({ seriesId: "se-tx-hourly" }).success).toBe(true);
    expect(trendChartProps.safeParse({ seriesId: 42 }).success).toBe(false);
    expect(sparklineProps.safeParse({}).success).toBe(false);
    expect(leaderTableProps.safeParse({ leadersId: "ld-agents" }).success).toBe(true);
    expect(transferFeedProps.safeParse({ feedId: "fd-recent" }).success).toBe(true);
    expect(bridgeFlowProps.safeParse({ bridgeId: "br-today" }).success).toBe(true);
    expect(entityCardProps.safeParse({ entityId: "en-one" }).success).toBe(true);
    expect(entityCardProps.safeParse({ address: "0x1" }).success).toBe(false);
  });

  it("keeps note tones and the screen shape closed", () => {
    expect(noteProps.safeParse({ text: "Quiet day.", tone: "info" }).success).toBe(true);
    expect(noteProps.safeParse({ text: "Quiet day.", tone: "party" }).success).toBe(false);
    expect(screenProps.safeParse({ title: "Network today", blocks: [] }).success).toBe(true);
    expect(screenProps.safeParse({ blocks: [] }).success).toBe(false);
  });
});

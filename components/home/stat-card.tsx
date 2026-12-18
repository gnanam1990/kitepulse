"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatNumber } from "@/lib/utils";
import { ArrowUp, ArrowDown, Minus } from "lucide-react";

interface StatCardProps {
  label: string;
  value: number;
  /** Null when there is no previous window to compare with. */
  deltaPercent: number | null;
  format?: "number" | "usdce";
  formattedValue?: string;
}

export function StatCard({
  label,
  value,
  deltaPercent,
  format = "number",
  formattedValue,
}: StatCardProps) {
  const displayValue =
    formattedValue ?? (format === "usdce" ? `$${formatNumber(value)}` : formatNumber(value));

  const noBaseline = deltaPercent === null;
  const isPositive = deltaPercent !== null && deltaPercent > 0;
  const isNegative = deltaPercent !== null && deltaPercent < 0;
  const isZero = deltaPercent === 0;
  const shownPercent = Math.abs(deltaPercent ?? 0).toFixed(1);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold font-mono">{displayValue}</div>
        <div className="flex items-center gap-1 mt-1">
          {isPositive && (
            <Badge variant="outline" className="text-green-500 border-green-500/20 bg-green-500/10">
              <ArrowUp className="h-3 w-3" />
              {shownPercent}%
            </Badge>
          )}
          {isNegative && (
            <Badge variant="outline" className="text-red-500 border-red-500/20 bg-red-500/10">
              <ArrowDown className="h-3 w-3" />
              {shownPercent}%
            </Badge>
          )}
          {isZero && (
            <Badge variant="outline" className="text-muted-foreground">
              <Minus className="h-3 w-3" />
              0%
            </Badge>
          )}
          {noBaseline ? (
            <span className="text-xs text-muted-foreground">no prev 24h baseline</span>
          ) : (
            <span className="text-xs text-muted-foreground ml-1">vs prev 24h</span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

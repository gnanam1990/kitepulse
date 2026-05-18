"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatNumber } from "@/lib/utils";
import { ArrowUp, ArrowDown, Minus } from "lucide-react";

interface StatCardProps {
  label: string;
  value: number;
  deltaPercent: number;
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

  const isPositive = deltaPercent > 0;
  const isNegative = deltaPercent < 0;
  const isZero = deltaPercent === 0;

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
              {deltaPercent.toFixed(1)}%
            </Badge>
          )}
          {isNegative && (
            <Badge variant="outline" className="text-red-500 border-red-500/20 bg-red-500/10">
              <ArrowDown className="h-3 w-3" />
              {Math.abs(deltaPercent).toFixed(1)}%
            </Badge>
          )}
          {isZero && (
            <Badge variant="outline" className="text-muted-foreground">
              <Minus className="h-3 w-3" />
              0%
            </Badge>
          )}
          <span className="text-xs text-muted-foreground ml-1">vs prev 24h</span>
        </div>
      </CardContent>
    </Card>
  );
}

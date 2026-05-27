"use client";

import { useSyncExternalStore } from "react";
import { AreaChart, Area, Tooltip, ResponsiveContainer } from "recharts";

interface SparklineProps {
  data: { hour: number; value: number }[];
  color?: string;
  label: string;
}

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function Sparkline({ data, color = "var(--primary)", label }: SparklineProps) {
  const mounted = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  const gradientId = `gradient-${label.replace(/[^a-z0-9]/gi, "-").toLowerCase()}`;

  if (!mounted) {
    return <div className="h-16 min-h-16 w-full min-w-0" aria-hidden="true" />;
  }

  return (
    <div className="h-16 min-h-16 w-full min-w-0 overflow-hidden">
      <ResponsiveContainer
        width="100%"
        height="100%"
        minWidth={1}
        minHeight={1}
        initialDimension={{ width: 300, height: 64 }}
      >
        <AreaChart data={data} margin={{ top: 0, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.3} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Tooltip
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: "6px",
              fontSize: "12px",
              padding: "4px 8px",
            }}
            labelFormatter={() => ""}
            formatter={(value) => [Number(value), label]}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.5}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

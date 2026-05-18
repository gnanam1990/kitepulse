"use client";

import { useState, useEffect, useCallback } from "react";
import { Sparkline } from "./sparkline";

interface SparklineClientProps {
  data: { hour: number; value: number }[];
  color: string;
  label: string;
}

export function SparklineClient({ data: initialData, color, label }: SparklineClientProps) {
  const [data, setData] = useState(initialData);

  const refreshData = useCallback(async () => {
    try {
      const metric = label.toLowerCase().includes("volume")
        ? "volume"
        : label.toLowerCase().includes("agent")
          ? "agents"
          : label.toLowerCase().includes("service")
            ? "services"
            : "txCount";

      const res = await fetch(`/api/hourly?metric=${metric}`);
      if (res.ok) {
        const newData = await res.json();
        setData(newData);
      }
    } catch {
      // Silently fail
    }
  }, [label]);

  useEffect(() => {
    const interval = setInterval(refreshData, 60000);
    return () => clearInterval(interval);
  }, [refreshData]);

  return <Sparkline data={data} color={color} label={label} />;
}

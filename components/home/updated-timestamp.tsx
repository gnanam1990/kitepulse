"use client";

import { useState, useEffect } from "react";

export function UpdatedTimestampClient() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="text-xs text-muted-foreground font-mono">
      Updated {seconds}s ago
    </div>
  );
}

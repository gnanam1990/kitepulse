"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { Filter } from "lucide-react";

interface ServiceSortToggleProps {
  currentWindow: "24h" | "7d";
  currentSort: "revenue" | "uniquePayers";
}

export function ServiceSortToggle({ currentWindow, currentSort }: ServiceSortToggleProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const [minAmount, setMinAmount] = useState(searchParams.get("min") || "");
  const [maxAmount, setMaxAmount] = useState(searchParams.get("max") || "");

  function setParam(key: string, value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    router.push(`/services?${params.toString()}`);
  }

  function applyFilters() {
    const params = new URLSearchParams(searchParams.toString());
    if (minAmount) params.set("min", minAmount);
    else params.delete("min");
    if (maxAmount) params.set("max", maxAmount);
    else params.delete("max");
    router.push(`/services?${params.toString()}`);
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2">
        <div className="flex border rounded-md">
          <Button
            variant={currentSort === "revenue" ? "default" : "ghost"}
            size="sm"
            onClick={() => setParam("sort", "revenue")}
            className="rounded-r-none"
          >
            By Revenue
          </Button>
          <Button
            variant={currentSort === "uniquePayers" ? "default" : "ghost"}
            size="sm"
            onClick={() => setParam("sort", "uniquePayers")}
            className="rounded-l-none"
          >
            By Payers
          </Button>
        </div>
        <div className="flex border rounded-md">
          <Button
            variant={currentWindow === "24h" ? "default" : "ghost"}
            size="sm"
            onClick={() => setParam("window", "24h")}
            className="rounded-r-none"
          >
            24h
          </Button>
          <Button
            variant={currentWindow === "7d" ? "default" : "ghost"}
            size="sm"
            onClick={() => setParam("window", "7d")}
            className="rounded-l-none"
          >
            7d
          </Button>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter className="h-4 w-4 mr-1" />
          Filter
        </Button>
      </div>
      {showFilters && (
        <div className="flex items-center gap-2 p-2 border rounded-md bg-muted/50">
          <span className="text-xs text-muted-foreground">Min $:</span>
          <Input
            type="number"
            placeholder="0"
            className="h-8 w-24 text-xs"
            value={minAmount}
            onChange={(e) => setMinAmount(e.target.value)}
          />
          <span className="text-xs text-muted-foreground">Max $:</span>
          <Input
            type="number"
            placeholder="∞"
            className="h-8 w-24 text-xs"
            value={maxAmount}
            onChange={(e) => setMaxAmount(e.target.value)}
          />
          <Button size="sm" onClick={applyFilters}>Apply</Button>
        </div>
      )}
    </div>
  );
}

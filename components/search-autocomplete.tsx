"use client";

import { useRouter } from "next/navigation";
import { useState, useRef, useEffect, useMemo, type FormEvent } from "react";
import { Search, Hash, Wallet, Bot, Blocks } from "lucide-react";
import { Input } from "@/components/ui/input";

interface Suggestion {
  type: "tx" | "address" | "agent" | "validator";
  label: string;
  description: string;
  icon: React.ReactNode;
  route: string;
}

function getSuggestions(query: string): Suggestion[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const suggestions: Suggestion[] = [];

  if (/^0x[a-fA-F0-9]{64}$/.test(trimmed)) {
    suggestions.push({
      type: "tx",
      label: trimmed.slice(0, 10) + "...",
      description: "Transaction hash",
      icon: <Hash className="h-4 w-4" />,
      route: `/tx/${trimmed}`,
    });
  }

  if (/^0x[a-fA-F0-9]{40}$/.test(trimmed)) {
    suggestions.push(
      {
        type: "address",
        label: trimmed.slice(0, 10) + "...",
        description: "View as Service",
        icon: <Wallet className="h-4 w-4" />,
        route: `/services/${trimmed}`,
      },
      {
        type: "address",
        label: trimmed.slice(0, 10) + "...",
        description: "View as Agent",
        icon: <Bot className="h-4 w-4" />,
        route: `/agents/${trimmed}`,
      }
    );
  }

  if (/^agent_/.test(trimmed) || (trimmed.length > 3 && !trimmed.startsWith("0x"))) {
    suggestions.push({
      type: "agent",
      label: trimmed,
      description: "Agent ID",
      icon: <Bot className="h-4 w-4" />,
      route: `/agents/${trimmed}`,
    });
  }

  if (/^\d+$/.test(trimmed)) {
    suggestions.push({
      type: "validator",
      label: `Validator #${trimmed}`,
      description: "View staking",
      icon: <Blocks className="h-4 w-4" />,
      route: `/staking`,
    });
  }

  if (/^0x[a-fA-F0-9]+$/.test(trimmed) && trimmed.length > 2 && trimmed.length < 42) {
    suggestions.push({
      type: "tx",
      label: trimmed + "...",
      description: "Transaction hash (incomplete)",
      icon: <Hash className="h-4 w-4" />,
      route: `/tx/${trimmed}`,
    });
  }

  return suggestions.slice(0, 4);
}

export function SearchAutocomplete() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(() => getSuggestions(query), [query]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (selectedIndex >= 0 && suggestions[selectedIndex]) {
      router.push(suggestions[selectedIndex].route);
    } else if (suggestions.length > 0) {
      router.push(suggestions[0].route);
    }
    setQuery("");
    setShowSuggestions(false);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(prev + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, -1));
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
    }
  }

  function selectSuggestion(s: Suggestion) {
    router.push(s.route);
    setQuery("");
    setShowSuggestions(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <form onSubmit={handleSubmit}>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            ref={inputRef}
            type="search"
            placeholder="Search by address, tx hash, or agent ID..."
            className="pl-8 w-full md:w-[300px] lg:w-[400px]"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShowSuggestions(e.target.value.length > 0);
              setSelectedIndex(-1);
            }}
            onFocus={() => suggestions.length > 0 && query.length > 0 && setShowSuggestions(true)}
            onKeyDown={handleKeyDown}
          />
        </div>
      </form>
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-popover border rounded-md shadow-md z-50">
          {suggestions.map((s, i) => (
            <button
              key={`${s.route}-${i}`}
              className={`w-full flex items-center gap-3 px-3 py-2 text-sm hover:bg-accent transition-colors ${
                i === selectedIndex ? "bg-accent" : ""
              }`}
              onClick={() => selectSuggestion(s)}
              onMouseEnter={() => setSelectedIndex(i)}
            >
              <span className="text-muted-foreground">{s.icon}</span>
              <div className="flex-1 text-left">
                <div className="font-mono text-xs">{s.label}</div>
                <div className="text-xs text-muted-foreground">{s.description}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

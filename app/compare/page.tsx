"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Search } from "lucide-react";

export default function ComparePage() {
  const router = useRouter();
  const [address1, setAddress1] = useState("");
  const [address2, setAddress2] = useState("");
  const [type, setType] = useState<"services" | "agents">("services");

  function handleCompare(e: React.FormEvent) {
    e.preventDefault();
    if (!address1 || !address2) return;
    router.push(`/compare/${type}?a=${address1}&b=${address2}`);
  }

  return (
    <div className="container max-w-screen-2xl py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Compare</h1>
        <p className="text-muted-foreground mt-1">
          Compare two services or agents side by side
        </p>
      </div>

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>Select entities to compare</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCompare} className="space-y-4">
            <div className="flex gap-2">
              <Button
                type="button"
                variant={type === "services" ? "default" : "outline"}
                onClick={() => setType("services")}
              >
                Services
              </Button>
              <Button
                type="button"
                variant={type === "agents" ? "default" : "outline"}
                onClick={() => setType("agents")}
              >
                Agents
              </Button>
            </div>
            <div className="space-y-2">
              <Input
                placeholder={`First ${type === "services" ? "service" : "agent"} address (0x...)`}
                value={address1}
                onChange={(e) => setAddress1(e.target.value)}
                className="font-mono text-sm"
              />
              <Input
                placeholder={`Second ${type === "services" ? "service" : "agent"} address (0x...)`}
                value={address2}
                onChange={(e) => setAddress2(e.target.value)}
                className="font-mono text-sm"
              />
            </div>
            <Button type="submit" disabled={!address1 || !address2}>
              <Search className="h-4 w-4 mr-2" />
              Compare
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

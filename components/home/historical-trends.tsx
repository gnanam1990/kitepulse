import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDailyBuckets } from "@/lib/queries";
import { HistoricalChartClient } from "./historical-chart-client";

export async function HistoricalTrends() {
  const [txData, volumeData, agentsData, servicesData] = await Promise.all([
    getDailyBuckets("txCount", 30),
    getDailyBuckets("volume", 30),
    getDailyBuckets("agents", 30),
    getDailyBuckets("services", 30),
  ]);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold tracking-tight">30-Day Trends</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <TrendCard title="Daily Transactions" data={txData} color="#3b82f6" />
        <TrendCard title="Daily Volume ($)" data={volumeData} color="#10b981" />
        <TrendCard title="Daily Active Agents" data={agentsData} color="#8b5cf6" />
        <TrendCard title="Daily Active Services" data={servicesData} color="#f59e0b" />
      </div>
    </div>
  );
}

function TrendCard({
  title,
  data,
  color,
}: {
  title: string;
  data: { day: string; value: number }[];
  color: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <HistoricalChartClient data={data} color={color} label={title} />
      </CardContent>
    </Card>
  );
}

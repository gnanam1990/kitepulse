import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getHourlyBuckets } from "@/lib/queries";
import { SparklineClient } from "./sparkline-client";

export async function SparklineRow() {
  const [txData, volumeData, agentsData, servicesData] = await Promise.all([
    getHourlyBuckets("txCount"),
    getHourlyBuckets("volume"),
    getHourlyBuckets("agents"),
    getHourlyBuckets("services"),
  ]);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <SparklineCard title="Transactions / h" data={txData} color="var(--chart-1)" />
      <SparklineCard title="Volume / h ($)" data={volumeData} color="var(--chart-2)" />
      <SparklineCard title="Active Agents / h" data={agentsData} color="var(--chart-3)" />
      <SparklineCard title="Active Services / h" data={servicesData} color="var(--chart-4)" />
    </div>
  );
}

function SparklineCard({
  title,
  data,
  color,
}: {
  title: string;
  data: { hour: number; value: number }[];
  color: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-medium text-muted-foreground">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <SparklineClient data={data} color={color} label={title} />
      </CardContent>
    </Card>
  );
}

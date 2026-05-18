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
      <SparklineCard title="Transactions / h" data={txData} color="#3b82f6" />
      <SparklineCard title="Volume / h ($)" data={volumeData} color="#10b981" />
      <SparklineCard title="Active Agents / h" data={agentsData} color="#8b5cf6" />
      <SparklineCard title="Active Services / h" data={servicesData} color="#f59e0b" />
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

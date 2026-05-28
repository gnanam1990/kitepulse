const DEV_KITEINDEX_URL = "http://localhost:42069/graphql/public";

const KITEINDEX_URL =
  process.env.NEXT_PUBLIC_KITEINDEX_URL ||
  (process.env.NODE_ENV === "development" ? DEV_KITEINDEX_URL : "");

const EMPTY_KITEINDEX_RESPONSE = {
  transferEvents: { items: [] },
  bridgeTransfers: { items: [] },
  validatorRegistrations: { items: [] },
  delegatorRegistrations: { items: [] },
};

export async function gqlQuery<T>(
  query: string,
  variables?: Record<string, unknown>
): Promise<T> {
  if (!KITEINDEX_URL) {
    console.warn("KiteIndex unavailable: NEXT_PUBLIC_KITEINDEX_URL is not configured");
    return EMPTY_KITEINDEX_RESPONSE as T;
  }

  try {
    const res = await fetch(KITEINDEX_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    });

    if (!res.ok) {
      console.warn(`KiteIndex HTTP error: ${res.status} ${res.statusText}`);
      return EMPTY_KITEINDEX_RESPONSE as T;
    }

    const json = await res.json();

    if (json.errors?.length) {
      console.warn(
        `KiteIndex GraphQL error: ${json.errors
          .map((e: { message: string }) => e.message)
          .join(", ")}`
      );
      return EMPTY_KITEINDEX_RESPONSE as T;
    }

    return json.data as T;
  } catch (error) {
    console.warn("KiteIndex unavailable:", error);
    return EMPTY_KITEINDEX_RESPONSE as T;
  }
}

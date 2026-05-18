import { NextResponse } from "next/server";
import { getValidators, getDelegators } from "@/lib/queries";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") || "all";
  const limit = Math.min(Number(searchParams.get("limit")) || 100, 500);

  try {
    const [validators, delegators] = await Promise.all([
      type === "delegators" ? [] : getValidators(limit),
      type === "validators" ? [] : getDelegators(limit),
    ]);

    const totalStake = validators.reduce((sum, v) => sum + BigInt(v.stakeAmount), BigInt(0));
    const totalDelegated = delegators.reduce((sum, d) => sum + BigInt(d.stakeAmount), BigInt(0));

    return NextResponse.json(
      {
        data: {
          validators: validators.map((v) => ({
            validatorId: v.validatorId,
            owner: v.owner,
            stakeAmount: v.stakeAmount.toString(),
            delegationFeeBips: v.delegationFeeBips,
            minStakeDuration: v.minStakeDuration,
            timestamp: v.timestamp,
          })),
          delegators: delegators.map((d) => ({
            validatorId: d.validatorId,
            delegatorAddress: d.delegatorAddress,
            stakeAmount: d.stakeAmount.toString(),
            timestamp: d.timestamp,
          })),
        },
        meta: {
          validatorCount: validators.length,
          delegatorCount: delegators.length,
          totalStake: totalStake.toString(),
          totalDelegated: totalDelegated.toString(),
        },
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to fetch staking data", code: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}

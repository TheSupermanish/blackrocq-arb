"use client";

import { useActivityStore } from "@/stores/useActivityStore";
import { parseEther } from "viem";

export type ProtocolStats = {
  totalTransfers: number;
  totalSwaps: number;
  totalLiquidityOps: number;
  totalShielded: bigint;
  totalUnshielded: bigint;
};

export function useProtocolStats() {
  const { activities } = useActivityStore();

  let totalTransfers = 0;
  let totalSwaps = 0;
  let totalLiquidityOps = 0;
  let totalShielded = BigInt(0);
  let totalUnshielded = BigInt(0);

  for (const a of activities) {
    switch (a.type) {
      case "transfer_sent":
      case "transfer_received":
      case "transfer_claimed":
      case "transfer_reverted":
        totalTransfers++;
        break;
      case "swap":
        totalSwaps++;
        break;
      case "liquidity_added":
      case "liquidity_removed":
        totalLiquidityOps++;
        break;
      case "shielded":
        totalShielded += a.amount ? BigInt(a.amount) : BigInt(0);
        break;
      case "unshielded":
        totalUnshielded += a.amount ? BigInt(a.amount) : BigInt(0);
        break;
    }
  }

  return {
    stats: {
      totalTransfers,
      totalSwaps,
      totalLiquidityOps,
      totalShielded,
      totalUnshielded,
    },
    isLoading: false,
    refetch: () => {},
  };
}

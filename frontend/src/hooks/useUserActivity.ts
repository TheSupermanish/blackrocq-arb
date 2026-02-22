"use client";

import { useActivityStore, type LocalActivity } from "@/stores/useActivityStore";
import type { ActivityItem } from "@/types/activity";

export function useUserActivity() {
  const { activities } = useActivityStore();

  // Convert local activities to the ActivityItem format the dashboard expects
  const items: ActivityItem[] = activities.map((a: LocalActivity) => ({
    id: a.id,
    type: a.type,
    txHash: a.txHash as `0x${string}`,
    blockNumber: BigInt(0),
    tokenSymbol: a.tokenSymbol,
    counterparty: a.counterparty as `0x${string}` | undefined,
    amount: a.amount ? BigInt(a.amount) : undefined,
    transferId: a.transferId ? BigInt(a.transferId) : undefined,
  }));

  return {
    activities: items,
    isLoading: false,
    error: null,
    refetch: () => {},
  };
}

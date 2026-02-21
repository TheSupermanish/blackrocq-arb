import type { ActivityItem } from "@/types/activity";
import type { Address } from "viem";

const INDEXER_URL =
  process.env.NEXT_PUBLIC_INDEXER_URL || "http://localhost:9992";

async function fetchJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${INDEXER_URL}${path}`).catch(() => null);
  if (!res || !res.ok) {
    throw new Error(res ? `Indexer API error: ${res.status}` : "Indexer unavailable");
  }
  return res.json();
}

// --- Activity ---

type ActivityResponse = {
  items: {
    id: string;
    type: string;
    txHash: string;
    blockNumber: number;
    token?: string;
    counterparty?: string;
    transferId?: string;
    amount?: string;
    poolId?: string;
  }[];
  total: number;
};

export async function fetchUserActivity(
  user: string,
  type = "all",
  limit = 50,
  offset = 0
): Promise<{ items: ActivityItem[]; total: number }> {
  const data = await fetchJSON<ActivityResponse>(
    `/api/activity?user=${user}&type=${type}&limit=${limit}&offset=${offset}`
  );

  const items: ActivityItem[] = data.items.map((item) => ({
    id: item.id,
    type: item.type as ActivityItem["type"],
    txHash: item.txHash as `0x${string}`,
    blockNumber: BigInt(item.blockNumber),
    token: item.token as Address | undefined,
    counterparty: item.counterparty as Address | undefined,
    transferId: item.transferId != null ? BigInt(item.transferId) : undefined,
    amount: item.amount != null ? BigInt(item.amount) : undefined,
  }));

  return { items, total: data.total };
}

// --- Protocol Stats ---

type StatsResponse = {
  totalTransfers: number;
  totalSwaps: number;
  totalLiquidityOps: number;
  totalShielded: string;
  totalUnshielded: string;
};

export type ProtocolStats = {
  totalTransfers: number;
  totalSwaps: number;
  totalLiquidityOps: number;
  totalShielded: bigint;
  totalUnshielded: bigint;
};

export async function fetchProtocolStats(): Promise<ProtocolStats> {
  const data = await fetchJSON<StatsResponse>("/api/stats");
  return {
    totalTransfers: data.totalTransfers,
    totalSwaps: data.totalSwaps,
    totalLiquidityOps: data.totalLiquidityOps,
    totalShielded: BigInt(data.totalShielded),
    totalUnshielded: BigInt(data.totalUnshielded),
  };
}

// --- Transfers ---

type TransferResponse = {
  transferId: string;
  sender?: string;
  receiver?: string;
  token: string;
  claimed: boolean;
  reverted: boolean;
  blockNumber: number;
  txHash: string;
};

export type IncomingTransfer = {
  transferId: bigint;
  sender: Address;
  token: Address;
  tokenSymbol: string;
  claimed: boolean;
  reverted: boolean;
};

export type OutgoingTransfer = {
  transferId: bigint;
  receiver: Address;
  token: Address;
  tokenSymbol: string;
  claimed: boolean;
  reverted: boolean;
};

export async function fetchIncomingTransfers(
  user: string,
  tokenMap: Map<string, string>
): Promise<IncomingTransfer[]> {
  const data = await fetchJSON<TransferResponse[]>(
    `/api/transfers/incoming?user=${user}`
  );

  return data.map((t) => ({
    transferId: BigInt(t.transferId),
    sender: t.sender as Address,
    token: t.token as Address,
    tokenSymbol: tokenMap.get(t.token.toLowerCase()) ?? "???",
    claimed: t.claimed,
    reverted: t.reverted,
  }));
}

export async function fetchOutgoingTransfers(
  user: string,
  tokenMap: Map<string, string>
): Promise<OutgoingTransfer[]> {
  const data = await fetchJSON<TransferResponse[]>(
    `/api/transfers/outgoing?user=${user}`
  );

  return data.map((t) => ({
    transferId: BigInt(t.transferId),
    receiver: t.receiver as Address,
    token: t.token as Address,
    tokenSymbol: tokenMap.get(t.token.toLowerCase()) ?? "???",
    claimed: t.claimed,
    reverted: t.reverted,
  }));
}

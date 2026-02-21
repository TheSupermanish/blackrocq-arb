import type { Address } from "viem";

export type ActivityType =
  | "transfer_sent"
  | "transfer_received"
  | "transfer_claimed"
  | "transfer_reverted"
  | "swap"
  | "liquidity_added"
  | "liquidity_removed"
  | "shielded"
  | "unshielded";

export type ActivityItem = {
  id: string; // `${txHash}-${logIndex}`
  type: ActivityType;
  txHash: `0x${string}`;
  blockNumber: bigint;
  token?: Address;
  tokenSymbol?: string;
  counterparty?: Address; // other party (receiver/sender)
  amount?: bigint; // only for shielded/unshielded
  transferId?: bigint;
};

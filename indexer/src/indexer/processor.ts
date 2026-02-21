import type { Log } from "viem";

export type EventDoc = {
  id: string;
  eventName: string;
  txHash: string;
  logIndex: number;
  blockNumber: number;
  transferId?: string;
  sender?: string;
  receiver?: string;
  token?: string;
  swapper?: string;
  provider?: string;
  user?: string;
  encToken?: string;
  tokenIn?: string;
  poolId?: string;
  amount?: string;
};

/**
 * Transforms a raw viem log into a flat document for MongoDB.
 * All addresses are lowercased. BigInts are stringified.
 */
export function processLog(log: Log, eventName: string): EventDoc | null {
  const { transactionHash, logIndex, blockNumber } = log;
  if (!transactionHash || logIndex == null || blockNumber == null) return null;

  const args = (log as any).args ?? {};

  const base = {
    id: `${transactionHash}-${logIndex}`,
    eventName,
    txHash: transactionHash,
    logIndex,
    blockNumber: Number(blockNumber),
  };

  switch (eventName) {
    case "TransferCreated":
      return {
        ...base,
        transferId: args.transferId?.toString(),
        sender: (args.sender as string)?.toLowerCase(),
        receiver: (args.receiver as string)?.toLowerCase(),
        token: (args.token as string)?.toLowerCase(),
      } as EventDoc;

    case "TransferClaimed":
      return {
        ...base,
        transferId: args.transferId?.toString(),
        receiver: (args.receiver as string)?.toLowerCase(),
      } as EventDoc;

    case "TransferReverted":
      return {
        ...base,
        transferId: args.transferId?.toString(),
        sender: (args.sender as string)?.toLowerCase(),
      } as EventDoc;

    case "Swap":
      return {
        ...base,
        poolId: args.poolId as string,
        swapper: (args.swapper as string)?.toLowerCase(),
        tokenIn: (args.tokenIn as string)?.toLowerCase(),
      } as EventDoc;

    case "LiquidityAdded":
      return {
        ...base,
        poolId: args.poolId as string,
        provider: (args.provider as string)?.toLowerCase(),
      } as EventDoc;

    case "LiquidityRemoved":
      return {
        ...base,
        poolId: args.poolId as string,
        provider: (args.provider as string)?.toLowerCase(),
      } as EventDoc;

    case "Shielded":
      return {
        ...base,
        user: (args.user as string)?.toLowerCase(),
        encToken: (args.encToken as string)?.toLowerCase(),
        amount: args.amount?.toString(),
      } as EventDoc;

    case "Unshielded":
      return {
        ...base,
        user: (args.user as string)?.toLowerCase(),
        encToken: (args.encToken as string)?.toLowerCase(),
        amount: args.amount?.toString(),
      } as EventDoc;

    default:
      return null;
  }
}

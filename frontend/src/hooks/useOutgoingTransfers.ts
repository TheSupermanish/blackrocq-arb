"use client";

import { useState, useCallback, useEffect } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { getContracts, ShadowTransferABI, type TokenInfo } from "@/config/contracts";
import type { Address } from "viem";

export type OutgoingTransfer = {
  transferId: bigint;
  receiver: Address;
  token: Address;
  tokenSymbol: string;
  claimed: boolean;
  reverted: boolean;
};

export function useOutgoingTransfers() {
  const { address, chain } = useAccount();
  const publicClient = usePublicClient();
  const { tokens, mockTokens, shadowTransfer } = getContracts(chain?.id ?? 421614);

  const [transfers, setTransfers] = useState<OutgoingTransfer[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const tokenMap = new Map<string, string>(
    [...tokens, ...mockTokens].map((t: TokenInfo) => [t.address.toLowerCase(), t.symbol])
  );

  const fetchTransfers = useCallback(async () => {
    if (!address || !publicClient) return;

    setIsLoading(true);
    setError(null);

    try {
      const count = await publicClient.readContract({
        address: shadowTransfer,
        abi: ShadowTransferABI,
        functionName: "transferCount",
      }) as bigint;

      const results: OutgoingTransfer[] = [];

      for (let i = BigInt(0); i < count; i++) {
        const transfer = await publicClient.readContract({
          address: shadowTransfer,
          abi: ShadowTransferABI,
          functionName: "getTransfer",
          args: [i],
        }) as [Address, Address, Address, boolean, boolean];

        const [sender, receiver, token, claimed, reverted] = transfer;

        if (sender.toLowerCase() === address.toLowerCase()) {
          results.push({
            transferId: i,
            receiver,
            token,
            tokenSymbol: tokenMap.get(token.toLowerCase()) ?? "???",
            claimed,
            reverted,
          });
        }
      }

      setTransfers(results.reverse()); // newest first
    } catch (err) {
      setError(
        err instanceof Error ? err : new Error("Failed to fetch transfers")
      );
    } finally {
      setIsLoading(false);
    }
  }, [address, publicClient, shadowTransfer, tokens]);

  useEffect(() => {
    fetchTransfers();
  }, [fetchTransfers]);

  return { transfers, isLoading, error, refetch: fetchTransfers };
}

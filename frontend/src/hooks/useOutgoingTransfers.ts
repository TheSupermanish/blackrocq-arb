"use client";

import { useState, useCallback, useEffect } from "react";
import { useAccount } from "wagmi";
import { getContracts, type TokenInfo } from "@/config/contracts";
import { fetchOutgoingTransfers, type OutgoingTransfer } from "@/lib/api";

export type { OutgoingTransfer };

export function useOutgoingTransfers() {
  const { address, chain } = useAccount();
  const { tokens } = getContracts(chain?.id ?? 421614);

  const [transfers, setTransfers] = useState<OutgoingTransfer[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const tokenMap = new Map<string, string>(
    tokens.map((t: TokenInfo) => [t.address.toLowerCase(), t.symbol])
  );

  const fetchTransfers = useCallback(async () => {
    if (!address) return;

    setIsLoading(true);
    setError(null);

    try {
      const data = await fetchOutgoingTransfers(address, tokenMap);
      setTransfers(data);
    } catch (err) {
      // Indexer may not be running — fail silently
      setError(
        err instanceof Error ? err : new Error("Failed to fetch transfers")
      );
    } finally {
      setIsLoading(false);
    }
  }, [address, tokens]);

  useEffect(() => {
    fetchTransfers();
  }, [fetchTransfers]);

  return { transfers, isLoading, error, refetch: fetchTransfers };
}

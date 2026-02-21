"use client";

import { useState, useCallback, useEffect } from "react";
import { useAccount } from "wagmi";
import { getContracts, type TokenInfo } from "@/config/contracts";
import { fetchUserActivity } from "@/lib/api";
import type { ActivityItem } from "@/types/activity";

const POLL_INTERVAL_MS = 10_000;

export function useUserActivity() {
  const { address, chain } = useAccount();
  const { tokens } = getContracts(chain?.id ?? 421614);

  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const tokenMap = new Map<string, string>(
    tokens.map((t: TokenInfo) => [t.address.toLowerCase(), t.symbol])
  );

  const fetchActivity = useCallback(async () => {
    if (!address) return;

    setIsLoading(true);
    setError(null);

    try {
      const { items } = await fetchUserActivity(address);

      // Add tokenSymbol from local token map
      const enriched = items.map((item) => ({
        ...item,
        tokenSymbol: item.token
          ? tokenMap.get(item.token.toLowerCase()) ?? "???"
          : undefined,
      }));

      setActivities(enriched);
    } catch (err) {
      // Indexer may not be running — fail silently
      setError(
        err instanceof Error ? err : new Error("Failed to fetch activity")
      );
    } finally {
      setIsLoading(false);
    }
  }, [address, tokens]);

  // Initial fetch
  useEffect(() => {
    fetchActivity();
  }, [fetchActivity]);

  // Auto-polling every 10s
  useEffect(() => {
    if (!address) return;
    const interval = setInterval(fetchActivity, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [address, fetchActivity]);

  return { activities, isLoading, error, refetch: fetchActivity };
}

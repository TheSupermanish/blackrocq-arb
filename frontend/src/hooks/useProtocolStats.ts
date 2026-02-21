"use client";

import { useState, useCallback, useEffect } from "react";
import { fetchProtocolStats, type ProtocolStats } from "@/lib/api";

export type { ProtocolStats };

export function useProtocolStats() {
  const [stats, setStats] = useState<ProtocolStats | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchStats = useCallback(async () => {
    setIsLoading(true);

    try {
      const data = await fetchProtocolStats();
      setStats(data);
    } catch (err) {
      // Indexer may not be running — fail silently
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  return { stats, isLoading, refetch: fetchStats };
}

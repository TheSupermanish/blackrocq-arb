"use client";

import { useReadContract, useAccount } from "wagmi";
import { ShadowSwapABI } from "@/config/contracts";
import { useCofhe } from "@/hooks/useCofhe";
import { useState, useEffect } from "react";
import type { Address } from "viem";

export function useEncryptedShares(
  swapAddress: Address,
  poolId: `0x${string}` | undefined
) {
  const { address } = useAccount();
  const { isInitialized, unseal128 } = useCofhe();

  const { data, isLoading, refetch } = useReadContract({
    address: swapAddress,
    abi: ShadowSwapABI,
    functionName: "getShares",
    args: poolId && address ? [poolId, address] : undefined,
    query: {
      enabled: !!address && !!poolId,
    },
  });

  const encryptedHandle = data as bigint | undefined;

  const [decrypted, setDecrypted] = useState<bigint | null>(null);
  const [isUnsealing, setIsUnsealing] = useState(false);
  const [unsealError, setUnsealError] = useState<string | null>(null);

  useEffect(() => {
    if (!isInitialized || !encryptedHandle || encryptedHandle === BigInt(0)) {
      setDecrypted(encryptedHandle === BigInt(0) ? BigInt(0) : null);
      return;
    }

    let cancelled = false;
    setIsUnsealing(true);
    setUnsealError(null);

    unseal128(encryptedHandle)
      .then((value) => {
        if (!cancelled) setDecrypted(value);
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          if (!msg.includes("sealed data not found")) {
            console.error("Unseal LP shares failed:", err);
          }
          setUnsealError(msg);
        }
      })
      .finally(() => {
        if (!cancelled) setIsUnsealing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isInitialized, encryptedHandle, unseal128]);

  return {
    encryptedHandle,
    shares: decrypted,
    isLoading,
    isUnsealing,
    unsealError,
    refetch,
  };
}

"use client";

import { useReadContract, useAccount } from "wagmi";
import { EncryptedERC20ABI } from "@/config/contracts";
import { useCofhe } from "@/hooks/useCofhe";
import { useState, useEffect, useCallback, useRef } from "react";
import type { Address } from "viem";

const MAX_RETRIES = 3;
const RETRY_DELAY = 2000; // 2 seconds between retries

export function useEncryptedBalance(tokenAddress: Address | undefined) {
  const { address } = useAccount();
  const { isInitialized, unseal128 } = useCofhe();

  const { data, isLoading, refetch } = useReadContract({
    address: tokenAddress,
    abi: EncryptedERC20ABI,
    functionName: "balanceOfEncrypted",
    args: address ? [address] : undefined,
    query: {
      enabled: !!address && !!tokenAddress,
    },
  });

  const encryptedHandle = data as bigint | undefined;

  const [decrypted, setDecrypted] = useState<bigint | null>(null);
  const [isUnsealing, setIsUnsealing] = useState(false);
  const [unsealError, setUnsealError] = useState<string | null>(null);
  const retryCountRef = useRef(0);
  const [retryTrigger, setRetryTrigger] = useState(0);

  const attemptUnseal = useCallback(async (handle: bigint, attempt: number): Promise<bigint> => {
    try {
      return await unseal128(handle);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // Auto-retry on "sealed data not found" — common on testnet
      if (msg.includes("sealed data not found") && attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, RETRY_DELAY));
        return attemptUnseal(handle, attempt + 1);
      }
      throw err;
    }
  }, [unseal128]);

  useEffect(() => {
    if (!isInitialized || !encryptedHandle || encryptedHandle === BigInt(0)) {
      setDecrypted(encryptedHandle === BigInt(0) ? BigInt(0) : null);
      setUnsealError(null);
      return;
    }

    let cancelled = false;
    setIsUnsealing(true);
    setUnsealError(null);
    retryCountRef.current = 0;

    attemptUnseal(encryptedHandle, 0)
      .then((value) => {
        if (!cancelled) {
          setDecrypted(value);
          setUnsealError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          if (!msg.includes("sealed data not found")) {
            console.error("Unseal failed:", err);
          }
          setUnsealError(msg);
        }
      })
      .finally(() => {
        if (!cancelled) setIsUnsealing(false);
      });

    return () => { cancelled = true; };
  }, [isInitialized, encryptedHandle, attemptUnseal, retryTrigger]);

  // Manual retry function
  const retryUnseal = useCallback(() => {
    setDecrypted(null);
    setUnsealError(null);
    setRetryTrigger((n) => n + 1);
  }, []);

  return {
    encryptedHandle,
    balance: decrypted,
    isLoading,
    isUnsealing,
    unsealError,
    refetch,
    retryUnseal,
  };
}

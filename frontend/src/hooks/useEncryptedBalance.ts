"use client";

import { useReadContract, useAccount } from "wagmi";
import { EncryptedERC20ABI } from "@/config/contracts";
import { useCofhe } from "@/hooks/useCofhe";
import { useState, useEffect } from "react";
import type { Address } from "viem";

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
          // "sealed data not found" is expected on testnet when the threshold
          // network hasn't generated the sealed output yet — don't spam console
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
  }, [isInitialized, encryptedHandle, unseal128]);

  return {
    encryptedHandle,
    balance: decrypted,
    isLoading,
    isUnsealing,
    unsealError,
    refetch,
  };
}

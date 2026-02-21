"use client";

import { useState, useCallback } from "react";
import { useReadContract, useAccount } from "wagmi";
import { useCofhe } from "@/hooks/useCofhe";
import { ShadowTransferABI, getContracts } from "@/config/contracts";
import type { Address } from "viem";

/**
 * Hook to unseal a single transfer's encrypted amount on demand.
 * Reads the encrypted handle via `getTransferAmount(transferId)`,
 * then decrypts it client-side with cofhejs.
 */
export function useUnsealTransferAmount(transferId: bigint | undefined) {
  const { chain } = useAccount();
  const { shadowTransfer } = getContracts(chain?.id ?? 421614);
  const { isInitialized, unseal128 } = useCofhe();

  const { data: encryptedHandle } = useReadContract({
    address: shadowTransfer as Address,
    abi: ShadowTransferABI,
    functionName: "getTransferAmount",
    args: transferId !== undefined ? [transferId] : undefined,
    query: { enabled: transferId !== undefined },
  });

  const [amount, setAmount] = useState<bigint | null>(null);
  const [isUnsealing, setIsUnsealing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const unseal = useCallback(async () => {
    const handle = encryptedHandle as bigint | undefined;
    if (!isInitialized || !handle || handle === BigInt(0)) {
      if (handle === BigInt(0)) setAmount(BigInt(0));
      return;
    }

    setIsUnsealing(true);
    setError(null);
    try {
      const value = await unseal128(handle);
      setAmount(value);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes("sealed data not found")) {
        console.error("Transfer unseal failed:", err);
      }
      setError(msg);
    } finally {
      setIsUnsealing(false);
    }
  }, [isInitialized, encryptedHandle, unseal128]);

  return { amount, isUnsealing, error, unseal };
}

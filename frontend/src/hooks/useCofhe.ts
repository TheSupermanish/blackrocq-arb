"use client";

import { useEffect, useState, useCallback } from "react";
import { cofhejs, Encryptable, FheTypes } from "cofhejs/web";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";

type InEuint128 = {
  ctHash: bigint;
  securityZone: number;
  utype: number;
  signature: string;
};

type CofheState = {
  isInitialized: boolean;
  isInitializing: boolean;
  error: string | null;
  encrypt128: (value: bigint) => Promise<InEuint128>;
  unseal128: (ctHash: bigint) => Promise<bigint>;
};

let globalInitialized = false;

export function useCofhe(): CofheState {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();

  const [isInitialized, setIsInitialized] = useState(globalInitialized);
  const [isInitializing, setIsInitializing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isConnected || !publicClient || !walletClient || !address) {
      return;
    }

    if (globalInitialized) {
      setIsInitialized(true);
      return;
    }

    let cancelled = false;

    async function init() {
      setIsInitializing(true);
      setError(null);
      try {
        const result = await cofhejs.initializeWithViem({
          viemClient: publicClient,
          viemWalletClient: walletClient,
          environment: "TESTNET",
          generatePermit: true,
        });

        if (cancelled) return;

        if (result.success) {
          globalInitialized = true;
          setIsInitialized(true);
        } else {
          const msg = result.error?.message ?? String(result.error);
          console.error("cofhejs init failed:", msg);
          setError(msg);
        }
      } catch (err) {
        if (cancelled) return;
        const msg = (err as Error).message;
        console.error("cofhejs init exception:", err);
        setError(msg);
      } finally {
        if (!cancelled) setIsInitializing(false);
      }
    }

    init();
    return () => { cancelled = true; };
  }, [isConnected, publicClient, walletClient, address]);

  const encrypt128 = useCallback(
    async (value: bigint): Promise<InEuint128> => {
      if (!isInitialized) {
        throw new Error(
          "FHE encryption not ready. Please wait for CoFHE to initialize."
        );
      }

      const result = await cofhejs.encrypt([Encryptable.uint128(value)]);
      if (result.success) {
        return result.data[0];
      }
      throw new Error(result.error?.message ?? "Encryption failed");
    },
    [isInitialized]
  );

  const unseal128 = useCallback(
    async (ctHash: bigint): Promise<bigint> => {
      if (!isInitialized) {
        throw new Error(
          "FHE not ready. Please wait for CoFHE to initialize."
        );
      }

      const result = await cofhejs.unseal(ctHash, FheTypes.Uint128);
      if (result.success) {
        return result.data;
      }
      throw new Error(result.error?.message ?? "Unseal failed");
    },
    [isInitialized]
  );

  return { isInitialized, isInitializing, error, encrypt128, unseal128 };
}

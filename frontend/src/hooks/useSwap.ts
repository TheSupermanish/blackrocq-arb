"use client";

import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ShadowSwapABI } from "@/config/contracts";
import { parseEther, type Address } from "viem";

export function useSwap(swapAddress: Address) {
  const {
    writeContract,
    data: hash,
    isPending,
    error,
  } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } =
    useWaitForTransactionReceipt({ hash });

  const swap = async (
    poolId: `0x${string}`,
    tokenIn: Address,
    amount: string
  ) => {
    // In production: encrypt amount via cofhejs before sending
    // cofhejs.encrypt([Encryptable.uint128(parseEther(amount))])
    // For prototype, we pass a placeholder InEuint128 struct
    const amountWei = parseEther(amount);

    writeContract({
      address: swapAddress,
      abi: ShadowSwapABI,
      functionName: "swap",
      args: [
        poolId,
        tokenIn,
        {
          ctHash: amountWei,
          securityZone: 0,
          utype: 6,
          signature: "0x" as `0x${string}`,
        },
      ],
    });
  };

  return { swap, isPending, isConfirming, isSuccess, error };
}

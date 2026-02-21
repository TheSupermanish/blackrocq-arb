"use client";

import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ShadowSwapABI } from "@/config/contracts";
import { parseEther, type Address } from "viem";

export function usePool(swapAddress: Address) {
  const {
    writeContract,
    data: hash,
    isPending,
    error,
  } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } =
    useWaitForTransactionReceipt({ hash });

  const addLiquidity = async (
    poolId: `0x${string}`,
    amountA: string,
    amountB: string
  ) => {
    // In production: encrypt amounts via cofhejs
    writeContract({
      address: swapAddress,
      abi: ShadowSwapABI,
      functionName: "addLiquidity",
      args: [
        poolId,
        {
          ctHash: parseEther(amountA),
          securityZone: 0,
          utype: 6,
          signature: "0x" as `0x${string}`,
        },
        {
          ctHash: parseEther(amountB),
          securityZone: 0,
          utype: 6,
          signature: "0x" as `0x${string}`,
        },
      ],
    });
  };

  const removeLiquidity = async (
    poolId: `0x${string}`,
    shares: string
  ) => {
    writeContract({
      address: swapAddress,
      abi: ShadowSwapABI,
      functionName: "removeLiquidity",
      args: [
        poolId,
        {
          ctHash: parseEther(shares),
          securityZone: 0,
          utype: 6,
          signature: "0x" as `0x${string}`,
        },
      ],
    });
  };

  return {
    addLiquidity,
    removeLiquidity,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}

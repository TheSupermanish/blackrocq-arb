"use client";

import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ShadowTransferABI } from "@/config/contracts";
import { parseEther, type Address } from "viem";

export function useTransfer(transferAddress: Address) {
  const {
    writeContract,
    data: hash,
    isPending,
    error,
  } = useWriteContract();

  const { isLoading: isConfirming, isSuccess } =
    useWaitForTransactionReceipt({ hash });

  const createTransfer = async (
    receiver: Address,
    token: Address,
    amount: string
  ) => {
    // In production: encrypt amount via cofhejs
    const amountWei = parseEther(amount);

    writeContract({
      address: transferAddress,
      abi: ShadowTransferABI,
      functionName: "createTransfer",
      args: [
        receiver,
        token,
        {
          ctHash: amountWei,
          securityZone: 0,
          utype: 6,
          signature: "0x" as `0x${string}`,
        },
      ],
    });
  };

  const claimTransfer = async (transferId: bigint) => {
    writeContract({
      address: transferAddress,
      abi: ShadowTransferABI,
      functionName: "claimTransfer",
      args: [transferId],
    });
  };

  return {
    createTransfer,
    claimTransfer,
    isPending,
    isConfirming,
    isSuccess,
    error,
  };
}

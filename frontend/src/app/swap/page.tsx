"use client";

import { useState } from "react";
import {
  useAccount,
  useWriteContract,
  usePublicClient,
  useReadContract,
} from "wagmi";
import { parseEther, formatEther, encodePacked, keccak256, type Address } from "viem";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Button } from "@/components/Button";
import { TokenSelect } from "@/components/TokenSelect";
import { StepIndicator } from "@/components/StepIndicator";
import {
  getContracts,
  ShadowSwapABI,
  type TokenInfo,
} from "@/config/contracts";
import { useCofhe } from "@/hooks/useCofhe";
import { useEncryptedBalance } from "@/hooks/useEncryptedBalance";
import { ArrowDown, Lock, ExternalLink, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { extractRevertReason } from "@/lib/errors";
import { useActivityStore } from "@/stores/useActivityStore";

function getPoolId(tokenA: Address, tokenB: Address): `0x${string}` {
  const [t0, t1] =
    tokenA.toLowerCase() < tokenB.toLowerCase()
      ? [tokenA, tokenB]
      : [tokenB, tokenA];
  return keccak256(encodePacked(["address", "address"], [t0, t1]));
}

type TxStep = "idle" | "encrypting" | "submitting" | "confirming" | "done";

export default function SwapPage() {
  const { isConnected, chain, address } = useAccount();
  const { tokens, shadowSwap } = getContracts(chain?.id ?? 421614);
  const { encrypt128 } = useCofhe();
  const publicClient = usePublicClient();

  const [tokenIn, setTokenIn] = useState<TokenInfo | null>(null);
  const [tokenOut, setTokenOut] = useState<TokenInfo | null>(null);
  const [amountIn, setAmountIn] = useState("");
  const [txStep, setTxStep] = useState<TxStep>("idle");
  const [lastTxHash, setLastTxHash] = useState<`0x${string}` | null>(null);

  const { writeContractAsync } = useWriteContract();
  const { addActivity } = useActivityStore();

  const { balance: tokenInBalance, isUnsealing: balanceUnsealing } = useEncryptedBalance(tokenIn?.address);

  const poolId = tokenIn && tokenOut ? getPoolId(tokenIn.address, tokenOut.address) : undefined;
  const { data: poolData, isLoading: poolLoading } = useReadContract({
    address: shadowSwap,
    abi: ShadowSwapABI,
    functionName: "pools",
    args: poolId ? [poolId] : undefined,
    query: { enabled: !!poolId },
  });
  const poolInitialized = (poolData as [Address, Address, bigint, bigint, bigint, boolean] | undefined)?.[5] ?? false;
  const noPool = !!poolId && !poolLoading && !poolInitialized;

  const handleSwap = async () => {
    if (!tokenIn || !tokenOut || !amountIn || !address || !publicClient) return;

    const amount = parseFloat(amountIn);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Enter a valid amount");
      return;
    }

    try {
      setTxStep("encrypting");
      const amountWei = parseEther(amountIn);
      const encrypted = await encrypt128(amountWei);

      setTxStep("submitting");
      const poolId = getPoolId(tokenIn.address, tokenOut.address);

      const gasEstimate = await publicClient.estimateContractGas({
        address: shadowSwap,
        abi: ShadowSwapABI,
        functionName: "swap",
        args: [poolId, tokenIn.address, encrypted],
        account: address,
      });

      const hash = await writeContractAsync({
        address: shadowSwap,
        abi: ShadowSwapABI,
        functionName: "swap",
        args: [poolId, tokenIn.address, encrypted],
        gas: gasEstimate * BigInt(150) / BigInt(100),
      });

      setLastTxHash(hash);

      setTxStep("confirming");
      toast.success(
        `Swap submitted! Tx: ${hash.slice(0, 10)}...${hash.slice(-8)}`
      );

      addActivity({ type: "swap", txHash: hash, tokenSymbol: tokenIn.symbol });
      setTxStep("done");
      setAmountIn("");
    } catch (err) {
      console.error("Swap failed:", err);
      toast.error(extractRevertReason(err));
      setTxStep("idle");
    }
  };

  const availableTokensOut = tokens.filter(
    (t) => t.symbol !== tokenIn?.symbol
  );

  const isProcessing = txStep !== "idle" && txStep !== "done";

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-semibold text-white">Connect to Swap</h1>
        <p className="text-sm text-slate-500">
          Connect your wallet to Arbitrum Sepolia to start swapping.
        </p>
        <ConnectButton />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-6rem)] w-full flex-col items-center justify-center py-8">
      <div className="w-full max-w-[440px] space-y-3">
      <div className="relative rounded-[2rem] border border-white/10 bg-surface-dark/80 p-2 shadow-card backdrop-blur-2xl ring-1 ring-white/5">
        <div className="flex flex-col gap-1 p-4">
          {/* Header */}
          <div className="mb-3 flex items-center justify-between px-1">
            <h2 className="text-base font-semibold text-white">Secure Swap</h2>
            <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-xs font-medium text-slate-400">Encrypted AMM</span>
          </div>

          {/* You pay */}
          <div className="group rounded-2xl border border-transparent bg-surface-card/60 p-4 transition-all hover:border-white/5 hover:bg-surface-input">
            <div className="mb-3 flex justify-between">
              <label className="text-sm font-medium text-slate-400">You pay</label>
              {tokenIn && tokenInBalance !== null && !balanceUnsealing && (
                <button
                  type="button"
                  onClick={() => setAmountIn(formatEther(tokenInBalance))}
                  className="rounded-md border border-accent-blue/20 bg-accent-blue/10 px-2 py-0.5 text-xs font-semibold text-accent-blue transition-colors hover:bg-accent-blue/20"
                >
                  Max
                </button>
              )}
            </div>
            <div className="flex items-center justify-between gap-3">
              <input
                type="text"
                inputMode="decimal"
                value={amountIn}
                onChange={(e) => {
                  const val = e.target.value;
                  if (/^[0-9]*\.?[0-9]*$/.test(val)) {
                    setAmountIn(val);
                    setTxStep("idle");
                  }
                }}
                placeholder="0"
                className="w-0 flex-1 bg-transparent text-4xl font-medium text-white outline-none placeholder:text-slate-600"
              />
              <TokenSelect
                tokens={tokens}
                selected={tokenIn}
                onChange={(t) => {
                  setTokenIn(t);
                  if (tokenOut?.symbol === t.symbol) setTokenOut(null);
                  setTxStep("idle");
                  setLastTxHash(null);
                }}
              />
            </div>
            {tokenIn && (
              <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">
                {balanceUnsealing ? (
                  <>
                    <Lock className="h-3 w-3 animate-pulse" />
                    <span>Decrypting...</span>
                  </>
                ) : tokenInBalance !== null ? (
                  <span>Balance: {parseFloat(formatEther(tokenInBalance)).toLocaleString(undefined, { maximumFractionDigits: 4 })}</span>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />
                    <span>Balance: encrypted</span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Arrow divider */}
          <div className="relative z-10 -my-2 flex justify-center">
            <div className="rounded-xl border border-white/5 bg-surface-dark p-1.5">
              <div className="rounded-xl border border-white/5 bg-surface-card p-2 text-slate-400 shadow-lg transition-all hover:scale-110 hover:text-primary active:scale-95">
                <ArrowDown className="h-5 w-5" />
              </div>
            </div>
          </div>

          {/* You receive */}
          <div className="group rounded-2xl border border-transparent bg-surface-card/60 p-4 transition-all hover:border-white/5 hover:bg-surface-input">
            <div className="mb-3">
              <label className="text-sm font-medium text-slate-400">You receive</label>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-slate-600">
                <Lock className="h-5 w-5" />
                <span className="text-4xl font-medium">Encrypted</span>
              </div>
              <TokenSelect
                tokens={availableTokensOut}
                selected={tokenOut}
                onChange={(t) => {
                  setTokenOut(t);
                  setTxStep("idle");
                }}
              />
            </div>
          </div>
        </div>

        {txStep !== "idle" && (
          <div className="mx-4 mb-2 space-y-2">
            <StepIndicator
              label="Encrypting amount with FHE"
              status={txStep === "encrypting" ? "active" : "done"}
            />
            <StepIndicator
              label="Submitting swap transaction"
              status={
                txStep === "submitting"
                  ? "active"
                  : txStep === "encrypting"
                    ? "pending"
                    : "done"
              }
            />
            <StepIndicator
              label="Waiting for confirmation"
              status={
                txStep === "confirming"
                  ? "active"
                  : txStep === "done"
                    ? "done"
                    : "pending"
              }
            />
          </div>
        )}

        {noPool && (
          <div className="mx-4 mb-2 flex items-start gap-2 rounded-xl border border-amber-900/30 bg-amber-950/20 p-3 text-sm text-amber-400">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>No liquidity pool exists for this pair.</span>
          </div>
        )}

        <div className="px-4 pb-4">
          <Button
            className="w-full"
            size="lg"
            onClick={handleSwap}
            disabled={!tokenIn || !tokenOut || !amountIn || isProcessing || noPool}
          >
            {isProcessing ? (
              <span className="flex items-center gap-2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-slate-600 border-t-transparent" />
                {txStep === "encrypting" && "Encrypting..."}
                {txStep === "submitting" && "Confirm in wallet..."}
                {txStep === "confirming" && "Confirming..."}
              </span>
            ) : noPool ? (
              "No Pool Exists"
            ) : (
              "Swap"
            )}
          </Button>

          <p className="mt-3 text-center text-xs text-slate-600">
            0.3% fee. Encrypted amounts prevent MEV.
          </p>
        </div>
      </div>

      {lastTxHash && (
        <div className="rounded-[2rem] border border-white/10 bg-surface-dark/80 p-6 shadow-card backdrop-blur-2xl ring-1 ring-white/5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-emerald-400">Confirmed</p>
              <p className="font-mono text-xs text-slate-600">
                {lastTxHash.slice(0, 18)}...{lastTxHash.slice(-12)}
              </p>
            </div>
            <a
              href={`https://sepolia.arbiscan.io/tx/${lastTxHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-sm text-slate-400 hover:text-white"
            >
              View
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}

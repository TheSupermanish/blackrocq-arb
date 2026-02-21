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
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { TokenSelect } from "@/components/TokenSelect";
import { AmountInput } from "@/components/AmountInput";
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

function getPoolId(tokenA: Address, tokenB: Address): `0x${string}` {
  const [t0, t1] =
    tokenA.toLowerCase() < tokenB.toLowerCase()
      ? [tokenA, tokenB]
      : [tokenB, tokenA];
  return keccak256(encodePacked(["address", "address"], [t0, t1]));
}

type TxStep = "idle" | "encrypting" | "submitting" | "confirming" | "done";

function extractRevertReason(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("Not authorized operator")) return "Token contract hasn't authorized the swap contract. Contact the admin.";
  if (msg.includes("Pool does not exist")) return "No liquidity pool exists for this token pair.";
  if (msg.includes("reverted")) return "Transaction would fail. You may not have enough token balance.";
  return msg;
}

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

      await publicClient.simulateContract({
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
      });

      setLastTxHash(hash);

      setTxStep("confirming");
      toast.success(
        `Swap submitted! Tx: ${hash.slice(0, 10)}...${hash.slice(-8)}`
      );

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
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-6">
        <h1 className="text-3xl font-bold">Connect to Swap</h1>
        <p className="text-muted">
          Connect your wallet to Arbitrum Sepolia to start swapping.
        </p>
        <ConnectButton />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-6rem)] w-full flex-col items-center justify-center py-8">
      <div className="w-full max-w-[480px] space-y-4">
      <Card className="p-8">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold">Shadow Swap</h2>
          <span className="text-xs text-muted">Encrypted AMM</span>
        </div>

        <div className="flex flex-col gap-2">
          {/* You pay */}
          <div className="rounded-2xl bg-surface-card/60 p-4 transition-all hover:bg-surface-card/80">
            <p className="mb-2 text-xs font-medium text-muted">You pay</p>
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
                placeholder="0.0"
                className="w-0 flex-1 bg-transparent text-3xl font-medium text-foreground outline-none placeholder:text-muted/40"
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
              <div className="mt-3 flex items-center gap-2 text-xs text-muted">
                {balanceUnsealing ? (
                  <>
                    <Lock className="h-3 w-3 animate-pulse" />
                    <span>Decrypting balance...</span>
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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-surface-dark ring-2 ring-background">
              <ArrowDown className="h-4 w-4 text-muted" />
            </div>
          </div>

          {/* You receive */}
          <div className="rounded-2xl bg-surface-card/60 p-4 transition-all hover:bg-surface-card/80">
            <p className="mb-2 text-xs font-medium text-muted">You receive</p>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-muted/40">
                <Lock className="h-5 w-5" />
                <span className="text-3xl font-medium">Encrypted</span>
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

        {/* Step indicators */}
        {txStep !== "idle" && (
          <div className="mt-5 space-y-2">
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
              label="Waiting for block confirmation"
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
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-yellow-500/20 bg-yellow-500/5 p-3 text-sm text-yellow-400">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>No liquidity pool exists for this pair. Create one on the Pool page first.</span>
          </div>
        )}

        <Button
          className="mt-6 w-full"
          size="lg"
          onClick={handleSwap}
          disabled={!tokenIn || !tokenOut || !amountIn || isProcessing || noPool}
        >
          {isProcessing ? (
            <span className="flex items-center gap-2">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              {txStep === "encrypting" && "Encrypting..."}
              {txStep === "submitting" && "Confirm in wallet..."}
              {txStep === "confirming" && "Confirming..."}
            </span>
          ) : noPool ? (
            "No Pool Exists"
          ) : (
            "Swap (Encrypted)"
          )}
        </Button>

        <p className="mt-4 text-center text-xs text-muted">
          0.3% swap fee. Encrypted amounts prevent MEV.
        </p>
      </Card>

      {/* Last transaction */}
      {lastTxHash && (
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-success">Transaction Confirmed</p>
              <p className="font-mono text-xs text-muted">
                {lastTxHash.slice(0, 18)}...{lastTxHash.slice(-12)}
              </p>
            </div>
            <a
              href={`https://sepolia.arbiscan.io/tx/${lastTxHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-sm text-primary hover:underline"
            >
              View
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </Card>
      )}
      </div>
    </div>
  );
}

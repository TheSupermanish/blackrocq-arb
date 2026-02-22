"use client";

import { useState } from "react";
import { useAccount, useWriteContract, usePublicClient, useReadContract } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { parseEther, encodePacked, keccak256, type Address } from "viem";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { TokenSelect } from "@/components/TokenSelect";
import { AmountInput } from "@/components/AmountInput";
import { StepIndicator } from "@/components/StepIndicator";
import { TabGroup } from "@/components/TabGroup";
import {
  getContracts,
  ShadowSwapABI,
  type TokenInfo,
} from "@/config/contracts";
import { useCofhe } from "@/hooks/useCofhe";
import { useEncryptedShares } from "@/hooks/useEncryptedShares";
import { Plus, Minus, ExternalLink, AlertTriangle, Coins } from "lucide-react";
import { formatEther } from "viem";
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

type TxStep = "idle" | "encrypting" | "submitting" | "done";

const TABS = [
  { key: "add", label: "Add", icon: <Plus className="h-4 w-4" /> },
  { key: "remove", label: "Remove", icon: <Minus className="h-4 w-4" /> },
];

export default function PoolPage() {
  const { isConnected, chain, address } = useAccount();
  const { tokens, shadowSwap } = getContracts(chain?.id ?? 421614);
  const { encrypt128 } = useCofhe();
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();
  const { addActivity } = useActivityStore();

  const [tab, setTab] = useState<"add" | "remove">("add");
  const [tokenA, setTokenA] = useState<TokenInfo | null>(null);
  const [tokenB, setTokenB] = useState<TokenInfo | null>(null);
  const [amountA, setAmountA] = useState("");
  const [amountB, setAmountB] = useState("");
  const [shares, setShares] = useState("");
  const [txStep, setTxStep] = useState<TxStep>("idle");
  const [lastTxHash, setLastTxHash] = useState<string | null>(null);

  const poolId = tokenA && tokenB ? getPoolId(tokenA.address, tokenB.address) : undefined;
  const { data: poolData, isLoading: poolLoading } = useReadContract({
    address: shadowSwap,
    abi: ShadowSwapABI,
    functionName: "pools",
    args: poolId ? [poolId] : undefined,
    query: { enabled: !!poolId },
  });
  const poolInitialized = (poolData as [Address, Address, bigint, bigint, bigint, boolean] | undefined)?.[5] ?? false;
  const poolChecked = !!poolId && !poolLoading;

  const { shares: lpBalance, isLoading: sharesLoading, isUnsealing, refetch: refetchShares } = useEncryptedShares(shadowSwap, poolId);

  const handleAddLiquidity = async () => {
    if (!tokenA || !tokenB || !amountA || !amountB || !address || !publicClient) return;

    try {
      setTxStep("encrypting");
      const encA = await encrypt128(parseEther(amountA));
      const encB = await encrypt128(parseEther(amountB));

      setTxStep("submitting");
      const pid = getPoolId(tokenA.address, tokenB.address);

      const gasEstimate = await publicClient.estimateContractGas({
        address: shadowSwap,
        abi: ShadowSwapABI,
        functionName: "addLiquidity",
        args: [pid, encA, encB],
        account: address,
      });

      const hash = await writeContractAsync({
        address: shadowSwap,
        abi: ShadowSwapABI,
        functionName: "addLiquidity",
        args: [pid, encA, encB],
        gas: gasEstimate * BigInt(150) / BigInt(100),
      });

      setLastTxHash(hash);
      addActivity({ type: "liquidity_added", txHash: hash, tokenSymbol: `${tokenA.symbol}/${tokenB.symbol}` });
      setTxStep("done");
      toast.success(`Liquidity added! Tx: ${hash.slice(0, 10)}...`);
      setAmountA("");
      setAmountB("");
      refetchShares();
    } catch (err) {
      console.error("Add liquidity failed:", err);
      toast.error(extractRevertReason(err));
      setTxStep("idle");
    }
  };

  const handleRemoveLiquidity = async () => {
    if (!tokenA || !tokenB || !shares || !address || !publicClient) return;

    try {
      setTxStep("encrypting");
      const encShares = await encrypt128(parseEther(shares));

      setTxStep("submitting");
      const pid = getPoolId(tokenA.address, tokenB.address);

      const gasEstimate = await publicClient.estimateContractGas({
        address: shadowSwap,
        abi: ShadowSwapABI,
        functionName: "removeLiquidity",
        args: [pid, encShares],
        account: address,
      });

      const hash = await writeContractAsync({
        address: shadowSwap,
        abi: ShadowSwapABI,
        functionName: "removeLiquidity",
        args: [pid, encShares],
        gas: gasEstimate * BigInt(150) / BigInt(100),
      });

      setLastTxHash(hash);
      addActivity({ type: "liquidity_removed", txHash: hash, tokenSymbol: `${tokenA.symbol}/${tokenB.symbol}` });
      setTxStep("done");
      toast.success(`Liquidity removed! Tx: ${hash.slice(0, 10)}...`);
      setShares("");
      refetchShares();
    } catch (err) {
      console.error("Remove liquidity failed:", err);
      toast.error(extractRevertReason(err));
      setTxStep("idle");
    }
  };

  const availableTokensB = tokens.filter((t) => t.symbol !== tokenA?.symbol);
  const isProcessing = txStep !== "idle" && txStep !== "done";

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-6">
        <h1 className="text-3xl font-bold">Connect to Manage Liquidity</h1>
        <ConnectButton />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-6rem)] w-full flex-col items-center justify-center py-8">
      <div className="w-full max-w-[480px] space-y-4">
      <Card className="p-8">
        <h2 className="mb-2 text-xl font-bold">Liquidity Pool</h2>
        <p className="mb-6 text-sm text-zinc-500">
          Provide liquidity to encrypted AMM pools on-chain.
        </p>

        <TabGroup
          tabs={TABS}
          activeKey={tab}
          onChange={(key) => {
            setTab(key as "add" | "remove");
            setTxStep("idle");
          }}
        />

        <div className="mt-6">
          {/* Pool existence warning */}
          {poolChecked && !poolInitialized && (
            <div className="mb-4 flex items-start gap-2 rounded-2xl border border-yellow-500/20 bg-yellow-500/5 p-3 text-sm text-yellow-400">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {tab === "add"
                  ? "This pool doesn't exist yet. Adding liquidity will create it."
                  : "This pool doesn't exist yet. Switch to Add to create it first."}
              </span>
            </div>
          )}

          {/* LP Share Balance */}
          {poolChecked && poolInitialized && (
            <div className="mb-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
              <div className="flex items-center gap-2 text-sm text-zinc-500">
                <Coins className="h-4 w-4" />
                <span>Your LP Shares</span>
              </div>
              <div className="mt-1 text-lg font-semibold">
                {sharesLoading || isUnsealing ? (
                  <span className="flex items-center gap-2 text-sm text-zinc-500">
                    <div className="h-3 w-3 animate-spin rounded-full border-2 border-zinc-400 border-t-transparent" />
                    Decrypting...
                  </span>
                ) : lpBalance !== null ? (
                  formatEther(lpBalance)
                ) : (
                  <span className="text-zinc-500">--</span>
                )}
              </div>
            </div>
          )}

          {tab === "add" ? (
            <div className="flex flex-col gap-4">
              <TokenSelect tokens={tokens} selected={tokenA} onChange={(t) => { setTokenA(t); if (tokenB?.symbol === t.symbol) setTokenB(null); }} label="Token A" />
              <AmountInput value={amountA} onChange={setAmountA} label="Amount A" />
              <TokenSelect tokens={availableTokensB} selected={tokenB} onChange={setTokenB} label="Token B" />
              <AmountInput value={amountB} onChange={setAmountB} label="Amount B" />

              {txStep !== "idle" && (
                <div className="space-y-2">
                  <StepIndicator label="Encrypting amounts" status={txStep === "encrypting" ? "active" : "done"} />
                  <StepIndicator label="Confirm in wallet" status={txStep === "submitting" ? "active" : txStep === "done" ? "done" : "pending"} />
                </div>
              )}

              <Button className="w-full" size="lg" onClick={handleAddLiquidity} disabled={!tokenA || !tokenB || !amountA || !amountB || isProcessing}>
                {isProcessing ? (
                  <span className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    {txStep === "encrypting" ? "Encrypting..." : "Confirm in wallet..."}
                  </span>
                ) : (
                  "Add Liquidity"
                )}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <TokenSelect tokens={tokens} selected={tokenA} onChange={(t) => { setTokenA(t); if (tokenB?.symbol === t.symbol) setTokenB(null); }} label="Pool Token A" />
              <TokenSelect tokens={availableTokensB} selected={tokenB} onChange={setTokenB} label="Pool Token B" />
              <AmountInput value={shares} onChange={setShares} label="LP Shares to Remove" />
              <Button className="w-full" size="lg" onClick={handleRemoveLiquidity} disabled={!tokenA || !tokenB || !shares || isProcessing || (poolChecked && !poolInitialized)}>
                {isProcessing ? (
                  <span className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Processing...
                  </span>
                ) : (poolChecked && !poolInitialized) ? (
                  "No Pool Exists"
                ) : (
                  "Remove Liquidity"
                )}
              </Button>
            </div>
          )}
        </div>
      </Card>

      {lastTxHash && (
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-emerald-400">Transaction Confirmed</p>
              <p className="font-mono text-xs text-zinc-500">{lastTxHash.slice(0, 18)}...{lastTxHash.slice(-12)}</p>
            </div>
            <a href={`https://sepolia.arbiscan.io/tx/${lastTxHash}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sm text-zinc-400 hover:underline">
              View <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </Card>
      )}
      </div>
    </div>
  );
}

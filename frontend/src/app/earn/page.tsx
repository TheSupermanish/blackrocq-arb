"use client";

import { useState } from "react";
import {
  useAccount,
  useWriteContract,
  usePublicClient,
  useReadContract,
} from "wagmi";
import { parseEther, formatEther, type Address } from "viem";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Button } from "@/components/Button";
import { StepIndicator } from "@/components/StepIndicator";
import {
  getContracts,
  ShadowYieldVaultABI,
  type TokenInfo,
} from "@/config/contracts";
import { useEncryptedBalance } from "@/hooks/useEncryptedBalance";
import { useCofhe } from "@/hooks/useCofhe";
import {
  TrendingUp,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  ExternalLink,
  Lock,
  Sparkles,
  ShieldCheck,
  Info,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { extractRevertReason } from "@/lib/errors";
import { useActivityStore } from "@/stores/useActivityStore";
import { clsx } from "clsx";

type TxStep = "idle" | "encrypting" | "depositing" | "withdrawing" | "claiming" | "done";

const VAULT_STYLE: Record<string, { color: string; gradientFrom: string; gradientTo: string; iconBg: string; borderColor: string; glowColor: string; letter: string }> = {
  sETH: {
    color: "text-zinc-300", letter: "E",
    gradientFrom: "from-zinc-800/20", gradientTo: "to-zinc-900/5",
    iconBg: "bg-zinc-800 text-zinc-300 ring-zinc-700",
    borderColor: "border-zinc-700 hover:border-zinc-600",
    glowColor: "",
  },
  sUSDC: {
    color: "text-zinc-300", letter: "U",
    gradientFrom: "from-zinc-800/20", gradientTo: "to-zinc-900/5",
    iconBg: "bg-zinc-800 text-zinc-300 ring-zinc-700",
    borderColor: "border-zinc-700 hover:border-zinc-600",
    glowColor: "",
  },
  sBTC: {
    color: "text-zinc-300", letter: "B",
    gradientFrom: "from-zinc-800/20", gradientTo: "to-zinc-900/5",
    iconBg: "bg-zinc-800 text-zinc-300 ring-zinc-700",
    borderColor: "border-zinc-700 hover:border-zinc-600",
    glowColor: "",
  },
};

const DEFAULT_STYLE = VAULT_STYLE.sETH;

/* ──────────────────────────────────────────────────────── */
/*  Action Panel                                            */
/* ──────────────────────────────────────────────────────── */

function ActionPanel({ selectedToken }: { selectedToken: TokenInfo | null }) {
  const { chain, address } = useAccount();
  const { tokens, shadowYieldVault } = getContracts(chain?.id ?? 421614);
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { isInitialized, encrypt128 } = useCofhe();
  const { addActivity } = useActivityStore();

  const [tab, setTab] = useState<"deposit" | "withdraw">("deposit");
  const [amount, setAmount] = useState("");
  const [txStep, setTxStep] = useState<TxStep>("idle");
  const [lastTxHash, setLastTxHash] = useState<`0x${string}` | null>(null);

  const { balance: encBalance, isUnsealing } = useEncryptedBalance(selectedToken?.address);

  const { data: hasPosition } = useReadContract({
    address: shadowYieldVault,
    abi: ShadowYieldVaultABI,
    functionName: "hasPosition",
    args: address && selectedToken ? [selectedToken.address, address] : undefined,
    query: { enabled: !!address && !!selectedToken },
  });

  // Read APY from contract
  const { data: yieldBps } = useReadContract({
    address: shadowYieldVault,
    abi: ShadowYieldVaultABI,
    functionName: "getYieldBps",
    args: selectedToken ? [selectedToken.address] : undefined,
    query: { enabled: !!selectedToken },
  });

  const bps = yieldBps ? Number(yieldBps) : 0;
  const apyLabel = bps > 0 ? `${(bps / 100).toFixed(2)}%` : "—";

  const cfg = selectedToken ? (VAULT_STYLE[selectedToken.symbol] ?? DEFAULT_STYLE) : null;

  const handleDeposit = async () => {
    if (!selectedToken || !amount || !address || !publicClient || !isInitialized) return;
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) { toast.error("Enter a valid amount"); return; }

    try {
      setTxStep("encrypting");
      const amountWei = parseEther(amount);
      const encrypted = await encrypt128(amountWei);

      setTxStep("depositing");
      const gasEstimate = await publicClient!.estimateContractGas({
        address: shadowYieldVault,
        abi: ShadowYieldVaultABI,
        functionName: "deposit",
        args: [selectedToken.address, encrypted],
        account: address,
      });
      const hash = await writeContractAsync({
        address: shadowYieldVault,
        abi: ShadowYieldVaultABI,
        functionName: "deposit",
        args: [selectedToken.address, encrypted],
        gas: gasEstimate * BigInt(150) / BigInt(100),
      });

      setLastTxHash(hash);
      addActivity({ type: "yield_deposited", txHash: hash, tokenSymbol: selectedToken.symbol });
      setTxStep("done");
      toast.success(`Deposited ${amount} ${selectedToken.symbol} into yield vault!`);
      setAmount("");
    } catch (err) {
      console.error("Deposit failed:", err);
      toast.error(extractRevertReason(err));
      setTxStep("idle");
    }
  };

  const handleWithdraw = async () => {
    if (!selectedToken || !address) return;
    try {
      setTxStep("withdrawing");
      const hash = await writeContractAsync({
        address: shadowYieldVault,
        abi: ShadowYieldVaultABI,
        functionName: "withdraw",
        args: [selectedToken.address],
      });
      setLastTxHash(hash);
      addActivity({ type: "yield_withdrawn", txHash: hash, tokenSymbol: selectedToken.symbol });
      setTxStep("done");
      toast.success(`Withdrawn ${selectedToken.symbol} + yield!`);
    } catch (err) {
      console.error("Withdraw failed:", err);
      toast.error(extractRevertReason(err));
      setTxStep("idle");
    }
  };

  const handleClaimYield = async () => {
    if (!selectedToken || !address) return;
    try {
      setTxStep("claiming");
      const hash = await writeContractAsync({
        address: shadowYieldVault,
        abi: ShadowYieldVaultABI,
        functionName: "claimYield",
        args: [selectedToken.address],
      });
      setLastTxHash(hash);
      addActivity({ type: "yield_claimed", txHash: hash, tokenSymbol: selectedToken.symbol });
      setTxStep("done");
      toast.success(`Claimed ${selectedToken.symbol} yield!`);
    } catch (err) {
      console.error("Claim yield failed:", err);
      toast.error(extractRevertReason(err));
      setTxStep("idle");
    }
  };

  const isProcessing = txStep !== "idle" && txStep !== "done";

  if (!selectedToken || !cfg) {
    return (
      <div className="flex h-full flex-col items-center justify-center py-16 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-zinc-800/60 bg-zinc-900/50">
          <ArrowDownToLine className="h-7 w-7 text-slate-600" />
        </div>
        <p className="text-sm font-medium text-slate-500">Select a vault to get started</p>
        <p className="mt-1 text-xs text-slate-600">Choose a token from the list to deposit or withdraw</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Tab switcher */}
      <div className="flex rounded-xl bg-zinc-900/50 p-1">
        <button
          onClick={() => { setTab("deposit"); setTxStep("idle"); }}
          className={clsx(
            "flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-all duration-300",
            tab === "deposit" ? "bg-zinc-800 text-white shadow-sm" : "text-slate-500 hover:text-slate-300"
          )}
        >
          <ArrowDownToLine className="h-3.5 w-3.5" />
          Deposit
        </button>
        <button
          onClick={() => { setTab("withdraw"); setTxStep("idle"); }}
          className={clsx(
            "flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-all duration-300",
            tab === "withdraw" ? "bg-zinc-800 text-white shadow-sm" : "text-slate-500 hover:text-slate-300"
          )}
        >
          <ArrowUpFromLine className="h-3.5 w-3.5" />
          Withdraw
        </button>
      </div>

      {tab === "deposit" ? (
        <>
          {/* Amount input */}
          <div className="rounded-xl border border-zinc-800/60 bg-zinc-900/50 p-4 transition-all focus-within:border-zinc-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Amount</span>
              <span className="flex items-center gap-1 text-xs text-slate-500">
                {isUnsealing ? (
                  <><Lock className="h-3 w-3 animate-pulse" /> Decrypting...</>
                ) : encBalance !== null ? (
                  <>Bal: {parseFloat(formatEther(encBalance)).toLocaleString(undefined, { maximumFractionDigits: 4 })}</>
                ) : (
                  <><Lock className="h-3 w-3" /> Encrypted</>
                )}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-3">
              <input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => { if (/^[0-9]*\.?[0-9]*$/.test(e.target.value)) { setAmount(e.target.value); setTxStep("idle"); } }}
                placeholder="0.0"
                className="w-0 flex-1 bg-transparent text-2xl font-semibold text-white outline-none placeholder:text-slate-700"
              />
              <div className={clsx(
                "flex items-center gap-2 rounded-lg px-3 py-1.5 ring-1",
                cfg.iconBg
              )}>
                <span className="text-sm font-bold">{cfg.letter}</span>
                <span className="text-sm font-medium text-white">{selectedToken.symbol}</span>
              </div>
            </div>
          </div>

          {/* Yield preview */}
          <div className="flex items-center justify-between rounded-xl border border-zinc-800/60 bg-zinc-900/50 px-4 py-3">
            <span className="text-xs text-slate-500">Estimated yield</span>
            <span className={clsx("text-sm font-semibold", cfg.color)}>
              {apyLabel} APY
            </span>
          </div>

          {/* Steps */}
          {txStep !== "idle" && txStep !== "done" && (
            <div className="space-y-2">
              <StepIndicator label="Encrypting amount with FHE" status={txStep === "encrypting" ? "active" : "done"} />
              <StepIndicator label="Depositing into yield vault" status={txStep === "depositing" ? "active" : txStep === "encrypting" ? "pending" : "done"} />
            </div>
          )}

          {/* Success */}
          {txStep === "done" && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-400">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Now earning {apyLabel} APY on your {selectedToken.symbol}.</span>
            </div>
          )}

          <Button className="w-full" size="lg" onClick={handleDeposit} disabled={!amount || isProcessing || !isInitialized}>
            {isProcessing ? (
              <span className="flex items-center gap-2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                {txStep === "encrypting" && "Encrypting..."}
                {txStep === "depositing" && "Depositing..."}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <ArrowDownToLine className="h-4 w-4" />
                Deposit &amp; Earn
              </span>
            )}
          </Button>
        </>
      ) : (
        <>
          {/* Withdraw status */}
          <div className="rounded-xl border border-zinc-800/60 bg-zinc-900/50 p-4">
            <span className="text-xs text-slate-500">Position</span>
            <p className="mt-1 text-sm font-medium">
              {hasPosition ? (
                <span className="flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Active deposit — earning yield
                </span>
              ) : (
                <span className="text-slate-500">No active deposit</span>
              )}
            </p>
          </div>

          {txStep !== "idle" && txStep !== "done" && (
            <div className="space-y-2">
              <StepIndicator label={txStep === "claiming" ? "Claiming yield" : "Withdrawing principal + yield"} status={isProcessing ? "active" : "done"} />
            </div>
          )}

          {txStep === "done" && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-400">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{selectedToken.symbol} returned with accrued yield!</span>
            </div>
          )}

          <div className="flex gap-3">
            <Button className="flex-1" size="lg" variant="secondary" onClick={handleClaimYield} disabled={!hasPosition || isProcessing}>
              {txStep === "claiming" ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Claiming...
                </span>
              ) : (
                <span className="flex items-center gap-2"><Sparkles className="h-4 w-4" /> Claim Yield</span>
              )}
            </Button>
            <Button className="flex-1" size="lg" onClick={handleWithdraw} disabled={!hasPosition || isProcessing}>
              {txStep === "withdrawing" ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Withdrawing...
                </span>
              ) : (
                <span className="flex items-center gap-2"><ArrowUpFromLine className="h-4 w-4" /> Withdraw All</span>
              )}
            </Button>
          </div>
        </>
      )}

      {/* Tx link */}
      {lastTxHash && (
        <a
          href={`https://sepolia.arbiscan.io/tx/${lastTxHash}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-zinc-400 hover:underline"
        >
          View transaction <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────── */
/*  Page                                                    */
/* ──────────────────────────────────────────────────────── */

export default function EarnPage() {
  const { isConnected, chain } = useAccount();
  const { tokens, shadowYieldVault } = getContracts(chain?.id ?? 421614);
  const [selectedToken, setSelectedToken] = useState<TokenInfo | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-6">
        <div className="mb-2 flex h-20 w-20 items-center justify-center rounded-2xl border border-zinc-800/60 bg-zinc-900/50">
          <TrendingUp className="h-9 w-9 text-slate-600" />
        </div>
        <h1 className="text-2xl font-bold text-white">Private Yield Vaults</h1>
        <p className="max-w-sm text-center text-sm text-slate-500">
          Connect your wallet to deposit encrypted tokens and earn yield privately.
        </p>
        <ConnectButton />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-6rem)] w-full flex-col items-center justify-center py-8">
      <div className="w-full max-w-[520px] space-y-4">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6  ring-0 ">
          {/* Title */}
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 ring-1 ring-zinc-700">
              <TrendingUp className="h-4 w-4 text-zinc-400" />
            </div>
            <h2 className="flex-1 text-base font-semibold text-white">Yield Vaults</h2>
            <button
              onClick={() => setInfoOpen(true)}
              className="rounded-full p-1.5 text-slate-500 transition-colors hover:bg-zinc-800/50 hover:text-white"
              title="How do yield vaults work?"
            >
              <Info className="h-4 w-4" />
            </button>
          </div>

          {/* Vault selector */}
          <div className="mb-5 flex gap-2">
            {tokens.map((token) => {
              const cfg = VAULT_STYLE[token.symbol] ?? DEFAULT_STYLE;
              const isSelected = selectedToken?.symbol === token.symbol;
              return (
                <VaultPill
                  key={token.symbol}
                  token={token}
                  cfg={cfg}
                  isSelected={isSelected}
                  yieldVaultAddress={shadowYieldVault}
                  onClick={() => setSelectedToken(isSelected ? null : token)}
                />
              );
            })}
          </div>

          {/* Action panel */}
          <ActionPanel selectedToken={selectedToken} />
        </div>
      </div>

      {/* Info Modal */}
      {infoOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/70 "
            onClick={() => setInfoOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-xl ">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">How Yield Vaults Work</h3>
              <button
                onClick={() => setInfoOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-zinc-800/50 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[10px] font-bold text-zinc-400 ring-1 ring-zinc-700">1</span>
                <p className="text-xs leading-relaxed text-slate-400">
                  <span className="font-medium text-slate-200">Deposit encrypted tokens</span> — Your deposit amount is FHE-encrypted. Nobody can see how much you deposited.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[10px] font-bold text-zinc-400 ring-1 ring-zinc-700">2</span>
                <p className="text-xs leading-relaxed text-slate-400">
                  <span className="font-medium text-slate-200">Earn yield privately</span> — Yield accrues per-second on encrypted balances. APY rates are set per token.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[10px] font-bold text-zinc-400 ring-1 ring-zinc-700">3</span>
                <p className="text-xs leading-relaxed text-slate-400">
                  <span className="font-medium text-slate-200">Claim or withdraw anytime</span> — Claim yield without touching principal, or withdraw everything at once.
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-3 rounded-xl border border-zinc-800/60 bg-zinc-900/50 p-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
              <p className="text-xs leading-relaxed text-slate-400">
                <span className="font-medium text-slate-200">All positions are FHE-encrypted.</span>{" "}
                Deposit amounts, vault balances, and earned yield are invisible on-chain.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────── */
/*  Vault Pill (compact selector)                           */
/* ──────────────────────────────────────────────────────── */

function VaultPill({
  token,
  cfg,
  isSelected,
  yieldVaultAddress,
  onClick,
}: {
  token: TokenInfo;
  cfg: (typeof VAULT_STYLE)[string];
  isSelected: boolean;
  yieldVaultAddress: Address;
  onClick: () => void;
}) {
  const { data: yieldBps } = useReadContract({
    address: yieldVaultAddress,
    abi: ShadowYieldVaultABI,
    functionName: "getYieldBps",
    args: [token.address],
  });

  const bps = yieldBps ? Number(yieldBps) : 0;
  const apyLabel = bps > 0 ? `${(bps / 100).toFixed(1)}%` : "—";

  return (
    <button
      onClick={onClick}
      className={clsx(
        "group flex-1 rounded-xl border p-3 text-center transition-all duration-200",
        isSelected
          ? clsx(cfg.borderColor.replace("hover:", ""), "bg-zinc-900 ")
          : "border-zinc-800/80 bg-zinc-900/50 hover:border-zinc-800"
      )}
    >
      <div className={clsx(
        "mx-auto mb-1.5 flex h-9 w-9 items-center justify-center rounded-lg ring-1 text-sm font-bold",
        cfg.iconBg,
      )}>
        {cfg.letter}
      </div>
      <p className="text-xs font-semibold text-white">{token.symbol}</p>
      <p className={clsx("mt-0.5 text-xs font-bold", cfg.color)}>{apyLabel} <span className="text-[10px] font-normal text-slate-500">APY</span></p>
    </button>
  );
}

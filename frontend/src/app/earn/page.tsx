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
  Clock,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { extractRevertReason } from "@/lib/errors";
import { clsx } from "clsx";

type TxStep = "idle" | "encrypting" | "depositing" | "withdrawing" | "claiming" | "done";

const VAULT_STYLE: Record<string, { color: string; gradientFrom: string; gradientTo: string; iconBg: string; borderColor: string; glowColor: string; letter: string }> = {
  sETH: {
    color: "text-blue-400", letter: "E",
    gradientFrom: "from-blue-500/20", gradientTo: "to-blue-600/5",
    iconBg: "bg-blue-500/15 text-blue-400 ring-blue-500/30",
    borderColor: "border-blue-500/20 hover:border-blue-500/40",
    glowColor: "group-hover:shadow-[0_0_40px_-5px_rgba(59,130,246,0.3)]",
  },
  sUSDC: {
    color: "text-emerald-400", letter: "U",
    gradientFrom: "from-emerald-500/20", gradientTo: "to-emerald-600/5",
    iconBg: "bg-emerald-500/15 text-emerald-400 ring-emerald-500/30",
    borderColor: "border-emerald-500/20 hover:border-emerald-500/40",
    glowColor: "group-hover:shadow-[0_0_40px_-5px_rgba(16,185,129,0.3)]",
  },
  sBTC: {
    color: "text-amber-400", letter: "B",
    gradientFrom: "from-amber-500/20", gradientTo: "to-amber-600/5",
    iconBg: "bg-amber-500/15 text-amber-400 ring-amber-500/30",
    borderColor: "border-amber-500/20 hover:border-amber-500/40",
    glowColor: "group-hover:shadow-[0_0_40px_-5px_rgba(245,158,11,0.3)]",
  },
};

const DEFAULT_STYLE = VAULT_STYLE.sETH;

/* ──────────────────────────────────────────────────────── */
/*  Vault Row                                               */
/* ──────────────────────────────────────────────────────── */

function VaultRow({
  token,
  yieldVaultAddress,
  isSelected,
  onClick,
}: {
  token: TokenInfo;
  yieldVaultAddress: Address;
  isSelected: boolean;
  onClick: () => void;
}) {
  const { address } = useAccount();
  const { balance, isUnsealing } = useEncryptedBalance(token.address);
  const cfg = VAULT_STYLE[token.symbol] ?? DEFAULT_STYLE;

  // Read APY from contract
  const { data: yieldBps } = useReadContract({
    address: yieldVaultAddress,
    abi: ShadowYieldVaultABI,
    functionName: "getYieldBps",
    args: [token.address],
  });

  const bps = yieldBps ? Number(yieldBps) : 0;
  const apyLabel = bps > 0 ? `${(bps / 100).toFixed(2)}%` : "—";

  const { data: hasPosition } = useReadContract({
    address: yieldVaultAddress,
    abi: ShadowYieldVaultABI,
    functionName: "hasPosition",
    args: address ? [token.address, address] : undefined,
    query: { enabled: !!address },
  });

  const { data: depositTime } = useReadContract({
    address: yieldVaultAddress,
    abi: ShadowYieldVaultABI,
    functionName: "getDepositTime",
    args: address ? [token.address, address] : undefined,
    query: { enabled: !!address && !!hasPosition },
  });

  const depositTimestamp = depositTime ? Number(depositTime) : 0;
  const now = Math.floor(Date.now() / 1000);
  const daysDeposited = depositTimestamp > 0 ? Math.floor((now - depositTimestamp) / 86400) : 0;

  return (
    <button
      onClick={onClick}
      className={clsx(
        "group relative w-full overflow-hidden rounded-2xl border p-[1px] text-left transition-all duration-500",
        isSelected
          ? "border-white/20 shadow-card"
          : clsx(cfg.borderColor, cfg.glowColor, "shadow-none"),
      )}
    >
      {/* Gradient background */}
      <div className={clsx(
        "absolute inset-0 bg-gradient-to-r opacity-0 transition-opacity duration-500",
        cfg.gradientFrom, cfg.gradientTo,
        isSelected ? "opacity-100" : "group-hover:opacity-60"
      )} />

      <div className={clsx(
        "relative flex items-center gap-4 rounded-[calc(1rem-1px)] px-5 py-4 transition-all duration-300",
        isSelected ? "bg-surface-dark/60" : "bg-surface-dark/90"
      )}>
        {/* Token icon */}
        <div className={clsx(
          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 text-base font-bold transition-all duration-300",
          cfg.iconBg,
          isSelected && "scale-110"
        )}>
          {cfg.letter}
        </div>

        {/* Token info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-semibold text-white">{token.symbol}</span>
            <span className="text-xs text-slate-500">{token.name}</span>
          </div>
          <div className="mt-0.5 flex items-center gap-3 text-xs text-slate-500">
            {hasPosition ? (
              <span className="flex items-center gap-1 text-emerald-400/80">
                <Clock className="h-3 w-3" />
                {daysDeposited}d earning
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <Lock className="h-3 w-3" />
                {isUnsealing ? "Decrypting..." : balance !== null ? `${parseFloat(formatEther(balance)).toLocaleString(undefined, { maximumFractionDigits: 2 })} available` : "Balance encrypted"}
              </span>
            )}
          </div>
        </div>

        {/* APY */}
        <div className="flex shrink-0 flex-col items-end gap-0.5">
          <span className={clsx("text-xl font-bold tabular-nums tracking-tight", cfg.color)}>
            {apyLabel}
          </span>
          <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-slate-500">
            <TrendingUp className="h-3 w-3" />
            APY
          </span>
        </div>

        {/* Selection indicator */}
        <div className={clsx(
          "ml-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-all duration-300",
          isSelected
            ? "border-emerald-400 bg-emerald-400/20"
            : "border-white/10 bg-transparent"
        )}>
          {isSelected && <div className="h-2 w-2 rounded-full bg-emerald-400" />}
        </div>
      </div>
    </button>
  );
}

/* ──────────────────────────────────────────────────────── */
/*  Action Panel                                            */
/* ──────────────────────────────────────────────────────── */

function ActionPanel({ selectedToken }: { selectedToken: TokenInfo | null }) {
  const { chain, address } = useAccount();
  const { tokens, shadowYieldVault } = getContracts(chain?.id ?? 421614);
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { isInitialized, encrypt128 } = useCofhe();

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
      const hash = await writeContractAsync({
        address: shadowYieldVault,
        abi: ShadowYieldVaultABI,
        functionName: "deposit",
        args: [selectedToken.address, encrypted],
      });

      setLastTxHash(hash);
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
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/5 bg-white/[0.02]">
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
      <div className="flex rounded-xl bg-white/[0.03] p-1">
        <button
          onClick={() => { setTab("deposit"); setTxStep("idle"); }}
          className={clsx(
            "flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-all duration-300",
            tab === "deposit" ? "bg-white/10 text-white shadow-sm" : "text-slate-500 hover:text-slate-300"
          )}
        >
          <ArrowDownToLine className="h-3.5 w-3.5" />
          Deposit
        </button>
        <button
          onClick={() => { setTab("withdraw"); setTxStep("idle"); }}
          className={clsx(
            "flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-all duration-300",
            tab === "withdraw" ? "bg-white/10 text-white shadow-sm" : "text-slate-500 hover:text-slate-300"
          )}
        >
          <ArrowUpFromLine className="h-3.5 w-3.5" />
          Withdraw
        </button>
      </div>

      {tab === "deposit" ? (
        <>
          {/* Amount input */}
          <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 transition-all focus-within:border-white/10">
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
          <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3">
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
          <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4">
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
          className="flex items-center gap-1 text-xs text-primary hover:underline"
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

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-6">
        <div className="mb-2 flex h-20 w-20 items-center justify-center rounded-3xl border border-white/5 bg-white/[0.02]">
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
    <div className="mx-auto max-w-5xl px-4 pt-4 pb-16">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500/20 to-emerald-600/5 ring-1 ring-emerald-500/20">
            <TrendingUp className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Yield Vaults</h1>
            <p className="text-xs text-slate-500">Deposit encrypted tokens. Earn privately.</p>
          </div>
        </div>
      </div>

      {/* Main layout — vault list + action panel */}
      <div className="grid gap-6 md:grid-cols-[1fr,380px]">
        {/* Left: Vault list */}
        <div className="flex flex-col gap-3">
          {/* Column header */}
          <div className="flex items-center justify-between px-5 pb-1">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-600">Vault</span>
            <div className="flex items-center gap-12 pr-7">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-slate-600">APY</span>
            </div>
          </div>

          {tokens.map((token) => (
            <VaultRow
              key={token.symbol}
              token={token}
              yieldVaultAddress={shadowYieldVault}
              isSelected={selectedToken?.symbol === token.symbol}
              onClick={() => setSelectedToken(
                selectedToken?.symbol === token.symbol ? null : token
              )}
            />
          ))}

          {/* Privacy note */}
          <div className="mt-2 flex items-start gap-3 rounded-2xl border border-white/5 bg-white/[0.02] px-5 py-4">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
            <div className="space-y-1 text-xs leading-relaxed text-slate-500">
              <p>
                <span className="font-medium text-slate-400">All positions are FHE-encrypted.</span>{" "}
                Deposit amounts, vault balances, and earned yield are invisible on-chain.
              </p>
              <p>
                Yield accrues per-second. Claim anytime without withdrawing principal.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Action panel */}
        <div className="rounded-2xl border border-white/10 bg-surface-dark/80 p-6 shadow-card ring-1 ring-white/5 backdrop-blur-2xl md:sticky md:top-28 md:self-start">
          <ActionPanel selectedToken={selectedToken} />
        </div>
      </div>
    </div>
  );
}

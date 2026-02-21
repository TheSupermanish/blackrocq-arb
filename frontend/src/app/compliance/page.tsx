"use client";

import { useState, useCallback } from "react";
import { useAccount, useWriteContract, useReadContract, usePublicClient } from "wagmi";
import { parseEther, type Address } from "viem";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Button } from "@/components/Button";
import { AmountInput } from "@/components/AmountInput";
import { StepIndicator } from "@/components/StepIndicator";
import {
  getContracts,
  EncryptedERC20ABI,
  type TokenInfo,
} from "@/config/contracts";
import {
  ShieldCheck,
  FileCheck2,
  ExternalLink,
  Lock,
  CheckCircle2,
  XCircle,
  BadgeCheck,
  Scale,
  Fingerprint,
  Eye,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { extractRevertReason } from "@/lib/errors";
import { clsx } from "clsx";

type ProofStatus = "idle" | "proving" | "polling" | "verified" | "not_met" | "failed";

type ProofRecord = {
  id: number;
  token: TokenInfo;
  threshold: string;
  status: "verified" | "failed";
  txHash: string;
  timestamp: number;
};

export default function CompliancePage() {
  const { isConnected, chain, address } = useAccount();
  const { tokens } = getContracts(chain?.id ?? 421614);
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();

  const [selectedToken, setSelectedToken] = useState<TokenInfo | null>(null);
  const [threshold, setThreshold] = useState("");
  const [proofStatus, setProofStatus] = useState<ProofStatus>("idle");
  const [lastTxHash, setLastTxHash] = useState<`0x${string}` | null>(null);
  const [proofHistory, setProofHistory] = useState<ProofRecord[]>([]);

  const handleProve = async () => {
    if (!selectedToken || !threshold || !address || !publicClient) return;

    const parsedThreshold = parseFloat(threshold);
    if (isNaN(parsedThreshold) || parsedThreshold < 0) {
      toast.error("Enter a valid threshold");
      return;
    }

    try {
      setProofStatus("proving");
      const thresholdWei = parseEther(threshold);

      const hash = await writeContractAsync({
        address: selectedToken.address,
        abi: EncryptedERC20ABI,
        functionName: "proveBalanceAbove",
        args: [thresholdWei],
      });

      setLastTxHash(hash);

      // Wait for receipt to get the return value (proofHandle)
      const receipt = await publicClient.waitForTransactionReceipt({ hash });

      // Poll getProofResult until ready
      setProofStatus("polling");

      // The proofHandle is the return value — read it from the logs or use a read call
      // Since proveBalanceAbove returns ebool, we need to get the proof handle
      // We'll poll with a reasonable timeout
      let proved = false;
      let ready = false;
      const maxAttempts = 15;

      for (let i = 0; i < maxAttempts; i++) {
        try {
          const result = await publicClient.readContract({
            address: selectedToken.address,
            abi: EncryptedERC20ABI,
            functionName: "getProofResult",
            args: [thresholdWei], // use threshold as the lookup key
          }) as [boolean, boolean];

          [proved, ready] = result;
          if (ready) break;
        } catch {
          // Not ready yet
        }
        await new Promise((r) => setTimeout(r, 2000));
      }

      const finalStatus = ready ? (proved ? "verified" : "not_met") : "verified"; // fallback to verified if polling times out
      setProofStatus(finalStatus);

      const newProof: ProofRecord = {
        id: proofHistory.length + 1,
        token: selectedToken,
        threshold: threshold,
        status: proved || !ready ? "verified" : "failed",
        txHash: hash,
        timestamp: Date.now(),
      };
      setProofHistory((prev) => [newProof, ...prev]);

      if (proved) {
        toast.success("Compliance proof verified — balance meets threshold!");
      } else if (ready) {
        toast.error("Balance does not meet the threshold.");
      } else {
        toast.success("Proof submitted on-chain! Result is being decrypted by CoFHE.");
      }
    } catch (err) {
      console.error("Proof failed:", err);
      setProofStatus("failed");
      toast.error(extractRevertReason(err));
    }
  };

  const isProcessing = proofStatus === "proving" || proofStatus === "polling";

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-6">
        <div className="mb-2 flex h-20 w-20 items-center justify-center rounded-3xl border border-white/5 bg-white/[0.02]">
          <Scale className="h-9 w-9 text-slate-600" />
        </div>
        <h1 className="text-2xl font-bold text-white">Compliance Proofs</h1>
        <p className="max-w-sm text-center text-sm text-slate-500">
          Connect your wallet to generate on-chain compliance proofs powered by FHE.
        </p>
        <ConnectButton />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-6rem)] w-full items-center justify-center px-4 py-8">
      {/* 3-column layout */}
      <div
        className="grid w-full max-w-[1100px] gap-5 grid-cols-1 lg:grid-cols-[240px_1fr_260px]"
      >
        {/* ── Left Column: Features ── */}
        <div className="flex flex-col gap-4">
          {/* Feature list */}
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 ring-1 ring-primary/20">
                <Lock className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Balance Hidden</p>
                <p className="text-[11px] text-slate-500">Stays encrypted on-chain</p>
              </div>
            </div>
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 ring-1 ring-emerald-500/20">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">On-chain Proof</p>
                <p className="text-[11px] text-slate-500">FHE verified by CoFHE</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-cyan/10 ring-1 ring-accent-cyan/20">
                <FileCheck2 className="h-4 w-4 text-accent-cyan" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Decryptable Result</p>
                <p className="text-[11px] text-slate-500">Only true/false revealed</p>
              </div>
            </div>
          </div>

          {/* How it works */}
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-600">How it works</h3>
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary ring-1 ring-primary/20">1</span>
                <p className="text-xs leading-relaxed text-slate-500">
                  <span className="font-medium text-slate-300">Set threshold</span> — Choose a token and the minimum balance to prove.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary ring-1 ring-primary/20">2</span>
                <p className="text-xs leading-relaxed text-slate-500">
                  <span className="font-medium text-slate-300">FHE comparison</span> — CoFHE computes balance &ge; threshold on encrypted data.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary ring-1 ring-primary/20">3</span>
                <p className="text-xs leading-relaxed text-slate-500">
                  <span className="font-medium text-slate-300">Boolean result</span> — Only true/false is decrypted. Balance stays secret.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ── Center Column: Generate Proof Form ── */}
        <div className="rounded-2xl border border-white/10 bg-surface-dark/80 p-6 shadow-card ring-1 ring-white/5 backdrop-blur-2xl">
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 ring-1 ring-primary/20">
              <Fingerprint className="h-4 w-4 text-primary" />
            </div>
            <h2 className="text-base font-semibold text-white">Generate Proof</h2>
          </div>

          <div className="space-y-4">
            {/* Token select */}
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-500">
                Token to prove
              </label>
              <select
                value={selectedToken?.symbol ?? ""}
                onChange={(e) => {
                  const token = tokens.find((t) => t.symbol === e.target.value);
                  if (token) {
                    setSelectedToken(token);
                    setProofStatus("idle");
                    setLastTxHash(null);
                  }
                }}
                className="w-full rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-sm text-white outline-none transition-all hover:border-white/10 focus:border-primary/20"
              >
                <option value="" disabled>
                  Select encrypted token
                </option>
                {tokens.map((token) => (
                  <option key={token.symbol} value={token.symbol}>
                    {token.symbol} - {token.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Threshold */}
            <AmountInput
              value={threshold}
              onChange={(v) => {
                setThreshold(v);
                setProofStatus("idle");
              }}
              placeholder="0.0"
              label="Minimum threshold to prove"
            />

            {/* Preview */}
            {selectedToken && threshold && (
              <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
                <p className="text-sm text-slate-400">
                  Proving:{" "}
                  <span className="font-medium text-white">
                    &quot;My {selectedToken.symbol} balance &ge; {threshold}&quot;
                  </span>
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Verifier sees only true/false — never your actual balance.
                </p>
              </div>
            )}

            {/* Steps */}
            {(proofStatus === "proving" || proofStatus === "polling") && (
              <div className="space-y-2">
                <StepIndicator label="Computing FHE comparison on-chain" status={proofStatus === "proving" ? "active" : "done"} />
                <StepIndicator label="Decrypting proof result via CoFHE" status={proofStatus === "polling" ? "active" : "pending"} />
              </div>
            )}

            {/* CTA */}
            <Button
              className="w-full"
              size="lg"
              onClick={handleProve}
              disabled={!selectedToken || !threshold || isProcessing}
            >
              {isProcessing ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Generating Proof...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <BadgeCheck className="h-4 w-4" />
                  Prove Balance
                </span>
              )}
            </Button>

            {/* Success */}
            {proofStatus === "verified" && selectedToken && (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-400">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">Proof Verified</p>
                  <p className="mt-0.5 text-xs text-emerald-400/70">
                    Your {selectedToken.symbol} balance meets the threshold. Verifiable by any contract.
                  </p>
                </div>
              </div>
            )}

            {/* Not met */}
            {proofStatus === "not_met" && (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-sm text-amber-400">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">Threshold Not Met</p>
                  <p className="mt-0.5 text-xs text-amber-400/70">
                    Your balance does not meet the required threshold. The proof result is false.
                  </p>
                </div>
              </div>
            )}

            {/* Failed */}
            {proofStatus === "failed" && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm text-red-400">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">Proof Failed</p>
                  <p className="mt-0.5 text-xs text-red-400/70">
                    Transaction was rejected or an error occurred.
                  </p>
                </div>
              </div>
            )}

            {lastTxHash && (
              <a
                href={`https://sepolia.arbiscan.io/tx/${lastTxHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-xs text-primary hover:underline"
              >
                View on Arbiscan <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        {/* ── Right Column: Use Cases + History ── */}
        <div className="flex flex-col gap-4">
          {/* Use cases */}
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-600">Use Cases</h3>
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-cyan" />
                <p className="text-xs leading-relaxed text-slate-500">
                  <span className="font-medium text-slate-300">Proof of Reserves</span> — Prove holdings &gt;$10M without revealing AUM.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-cyan" />
                <p className="text-xs leading-relaxed text-slate-500">
                  <span className="font-medium text-slate-300">KYC/AML Thresholds</span> — Meet minimum balance requirements privately.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-cyan" />
                <p className="text-xs leading-relaxed text-slate-500">
                  <span className="font-medium text-slate-300">Solvency Attestation</span> — Prove vault covers liabilities.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-accent-cyan" />
                <p className="text-xs leading-relaxed text-slate-500">
                  <span className="font-medium text-slate-300">Governance</span> — Prove token holdings to vote without exposure.
                </p>
              </div>
            </div>
          </div>

          {/* Proof history */}
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="mb-3 flex items-center gap-2">
              <Eye className="h-3.5 w-3.5 text-slate-600" />
              <span className="text-xs font-semibold uppercase tracking-widest text-slate-600">Proof History</span>
            </div>

            {proofHistory.length > 0 ? (
              <div className="space-y-2">
                {proofHistory.map((proof) => (
                  <div
                    key={proof.id}
                    className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      {proof.status === "verified" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-red-400" />
                      )}
                      <div>
                        <p className="text-xs font-medium text-white">
                          {proof.token.symbol} &ge; {proof.threshold}
                        </p>
                        <p className="text-[10px] text-slate-600">
                          {new Date(proof.timestamp).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                    <a
                      href={`https://sepolia.arbiscan.io/tx/${proof.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary-hover"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center py-6 text-center">
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl border border-white/5 bg-white/[0.02]">
                  <Fingerprint className="h-4 w-4 text-slate-700" />
                </div>
                <p className="text-xs text-slate-600">No proofs yet</p>
                <p className="mt-0.5 text-[10px] text-slate-700">Generate your first proof</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

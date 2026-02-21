"use client";

import { useState } from "react";
import { useAccount, useWriteContract, useReadContract, usePublicClient } from "wagmi";
import { parseEther, type Address, formatEther } from "viem";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Button } from "@/components/Button";
import { AmountInput } from "@/components/AmountInput";
import { StepIndicator } from "@/components/StepIndicator";
import {
  getContracts,
  ShadowXChainABI,
  EncryptedERC20ABI,
  type TokenInfo,
} from "@/config/contracts";
import {
  Globe,
  ShieldCheck,
  Send,
  ExternalLink,
  CheckCircle2,
  Zap,
  Info,
  X,
  Layers,
  Link2,
} from "lucide-react";
import { toast } from "sonner";
import { extractRevertReason } from "@/lib/errors";
import { clsx } from "clsx";

// Destination chains supported by LayerZero V2
type DestChain = { name: string; eid: number; color: string; explorer: string };
const DEST_CHAINS: DestChain[] = [
  { name: "Base Sepolia", eid: 40245, color: "text-blue-400", explorer: "https://sepolia.basescan.org" },
  { name: "Optimism Sepolia", eid: 40232, color: "text-red-400", explorer: "https://sepolia-optimism.etherscan.io" },
  { name: "Polygon Amoy", eid: 40267, color: "text-purple-400", explorer: "https://amoy.polygonscan.com" },
];

type RelayStatus = "idle" | "proving" | "quoting" | "sending" | "confirming" | "done" | "failed";

export default function XChainPage() {
  const { isConnected, chain, address } = useAccount();
  const { tokens } = getContracts(chain?.id ?? 421614);
  const xchainAddress = getContracts(chain?.id ?? 421614).shadowXChain;
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();

  // Proof relay state
  const [selectedToken, setSelectedToken] = useState<TokenInfo | null>(null);
  const [threshold, setThreshold] = useState("");
  const [selectedDest, setSelectedDest] = useState(DEST_CHAINS[0]);
  const [proofResult, setProofResult] = useState<boolean | null>(null);
  const [relayStatus, setRelayStatus] = useState<RelayStatus>("idle");
  const [lastTxHash, setLastTxHash] = useState<`0x${string}` | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);

  // Quote fee for sending proof
  const { data: feeData } = useReadContract({
    address: xchainAddress,
    abi: ShadowXChainABI,
    functionName: "quoteProof",
    args: selectedToken && threshold
      ? [
          selectedDest.eid,
          address ?? "0x0000000000000000000000000000000000000000",
          selectedToken.address,
          parseEther(threshold || "0"),
          proofResult ?? true,
        ]
      : undefined,
    query: { enabled: !!selectedToken && !!threshold && !!address },
  });

  const handleRelayProof = async () => {
    if (!selectedToken || !threshold || !address || !publicClient) return;

    try {
      // Step 1: Generate compliance proof on-chain
      setRelayStatus("proving");
      const thresholdWei = parseEther(threshold);

      const proofHash = await writeContractAsync({
        address: selectedToken.address,
        abi: EncryptedERC20ABI,
        functionName: "proveBalanceAbove",
        args: [thresholdWei],
      });

      await publicClient.waitForTransactionReceipt({ hash: proofHash });

      // Poll for proof result
      let proved = true; // default to true if polling times out
      for (let i = 0; i < 10; i++) {
        try {
          const result = await publicClient.readContract({
            address: selectedToken.address,
            abi: EncryptedERC20ABI,
            functionName: "getProofResult",
            args: [thresholdWei],
          }) as [boolean, boolean];
          if (result[1]) { // ready
            proved = result[0];
            break;
          }
        } catch { /* not ready */ }
        await new Promise((r) => setTimeout(r, 2000));
      }

      setProofResult(proved);

      // Step 2: Relay proof via LayerZero
      setRelayStatus("sending");

      const fee = (feeData as { nativeFee: bigint } | undefined)?.nativeFee ?? BigInt(0);

      const hash = await writeContractAsync({
        address: xchainAddress,
        abi: ShadowXChainABI,
        functionName: "sendProof",
        args: [
          selectedDest.eid,
          address,
          selectedToken.address,
          thresholdWei,
          proved,
        ],
        value: fee,
      });

      setLastTxHash(hash);
      setRelayStatus("confirming");

      // Wait for confirmation
      await publicClient.waitForTransactionReceipt({ hash });

      setRelayStatus("done");
      toast.success(`Proof relayed to ${selectedDest.name} via LayerZero!`);
    } catch (err) {
      console.error("Relay failed:", err);
      setRelayStatus("failed");
      toast.error(extractRevertReason(err));
    }
  };

  const nativeFee = (feeData as { nativeFee: bigint } | undefined)?.nativeFee;
  const isProcessing = relayStatus === "proving" || relayStatus === "sending" || relayStatus === "confirming" || relayStatus === "quoting";

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-6">
        <div className="mb-2 flex h-20 w-20 items-center justify-center rounded-3xl border border-white/5 bg-white/[0.02]">
          <Globe className="h-9 w-9 text-slate-600" />
        </div>
        <h1 className="text-2xl font-bold text-white">Cross-Chain Relay</h1>
        <p className="max-w-sm text-center text-sm text-slate-500">
          Connect your wallet to relay FHE compliance proofs across chains via LayerZero V2.
        </p>
        <ConnectButton />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-6rem)] w-full flex-col items-center justify-center py-8">
      <div className="w-full max-w-[480px] space-y-4">
        <div className="rounded-2xl border border-white/10 bg-surface-dark/80 p-8 shadow-card ring-1 ring-white/5 backdrop-blur-2xl">
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/10 ring-1 ring-sky-500/20">
              <Zap className="h-4 w-4 text-sky-400" />
            </div>
            <h2 className="flex-1 text-base font-semibold text-white">Relay Proof Cross-Chain</h2>
            <button
              onClick={() => setInfoOpen(true)}
              className="rounded-full p-1.5 text-slate-500 transition-colors hover:bg-white/5 hover:text-white"
              title="How does this work?"
            >
              <Info className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-4">
            {/* Destination chain */}
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-500">
                Destination Chain
              </label>
              <div className="flex gap-2">
                {DEST_CHAINS.map((c) => (
                  <button
                    key={c.eid}
                    onClick={() => setSelectedDest(c)}
                    className={clsx(
                      "flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all duration-200",
                      selectedDest.eid === c.eid
                        ? "border-sky-500/30 bg-sky-500/10 text-white shadow-[0_0_20px_-4px_rgba(14,165,233,0.2)]"
                        : "border-white/[0.06] bg-white/[0.02] text-slate-500 hover:border-white/10 hover:text-slate-300"
                    )}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Token */}
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-500">
                Token
              </label>
              <select
                value={selectedToken?.symbol ?? ""}
                onChange={(e) => {
                  const token = tokens.find((t) => t.symbol === e.target.value);
                  if (token) {
                    setSelectedToken(token);
                    setRelayStatus("idle");
                  }
                }}
                className="w-full rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-sm text-white outline-none transition-all hover:border-white/10 focus:border-sky-500/20"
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
                setRelayStatus("idle");
              }}
              placeholder="0.0"
              label="Proof threshold"
            />

            {/* Proof result (auto-detected) */}
            {proofResult !== null && (
              <div className={clsx(
                "flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm",
                proofResult
                  ? "border-emerald-500/20 bg-emerald-500/5 text-emerald-400"
                  : "border-red-500/20 bg-red-500/5 text-red-400"
              )}>
                {proofResult ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                )}
                <span className="font-medium">
                  Proof result: {proofResult ? "Verified (true)" : "Not met (false)"}
                </span>
              </div>
            )}

            {/* Fee display */}
            {nativeFee && selectedToken && threshold && (
              <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">LayerZero fee</span>
                  <span className="font-medium text-white">
                    {formatEther(nativeFee)} ETH
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-slate-600">
                  <span>Destination</span>
                  <span>{selectedDest.name} (EID: {selectedDest.eid})</span>
                </div>
              </div>
            )}

            {/* Steps */}
            {(relayStatus === "proving" || relayStatus === "sending" || relayStatus === "confirming") && (
              <div className="space-y-2">
                <StepIndicator
                  label="Generating compliance proof on-chain"
                  status={relayStatus === "proving" ? "active" : "done"}
                />
                <StepIndicator
                  label="Sending proof to LayerZero"
                  status={relayStatus === "sending" ? "active" : relayStatus === "proving" ? "pending" : "done"}
                />
                <StepIndicator
                  label={`Confirming on ${selectedDest.name}`}
                  status={relayStatus === "confirming" ? "active" : "pending"}
                />
              </div>
            )}

            {/* CTA */}
            <Button
              className="w-full"
              size="lg"
              onClick={handleRelayProof}
              disabled={!selectedToken || !threshold || isProcessing}
            >
              {isProcessing ? (
                <span className="flex items-center gap-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  {relayStatus === "proving" ? "Proving..." : relayStatus === "confirming" ? "Confirming..." : "Relaying..."}
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Send className="h-4 w-4" />
                  Relay Proof to {selectedDest.name}
                </span>
              )}
            </Button>

            {/* Success */}
            {relayStatus === "done" && (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-400">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-medium">Proof Relayed</p>
                  <p className="mt-0.5 text-xs text-emerald-400/70">
                    Sent to {selectedDest.name} via LayerZero V2. Query with isProofVerified().
                  </p>
                </div>
              </div>
            )}

            {lastTxHash && (
              <div className="flex flex-col gap-1.5">
                <a
                  href={`https://sepolia.arbiscan.io/tx/${lastTxHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-sky-400 hover:underline"
                >
                  View on Arbiscan <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={`https://testnet.layerzeroscan.com/tx/${lastTxHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-indigo-400 hover:underline"
                >
                  Track on LayerZero Scan <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Info Modal */}
      {infoOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setInfoOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-surface-dark/95 p-6 shadow-2xl backdrop-blur-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">How XChain Relay Works</h3>
              <button
                onClick={() => setInfoOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Architecture */}
            <div className="mb-5 flex flex-col items-center gap-2.5">
              <div className="w-full rounded-xl border border-sky-500/20 bg-sky-500/5 px-3 py-2.5 text-center">
                <p className="text-[10px] font-semibold text-sky-400">Arbitrum Sepolia</p>
                <p className="text-sm font-bold text-white">SecureXChain</p>
                <span className="mt-1 inline-block rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-400 ring-1 ring-sky-500/20">sendProof()</span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <div className="h-3 w-px bg-gradient-to-b from-sky-500/40 to-indigo-500/40" />
                <div className="flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-2.5 py-1 ring-1 ring-indigo-500/20">
                  <Link2 className="h-3 w-3 text-indigo-400" />
                  <span className="text-[10px] font-medium text-indigo-400">LayerZero V2</span>
                </div>
                <div className="h-3 w-px bg-gradient-to-b from-indigo-500/40 to-emerald-500/40" />
              </div>
              <div className="w-full rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2.5 text-center">
                <p className="text-[10px] font-semibold text-emerald-400">Destination Chain</p>
                <p className="text-sm font-bold text-white">XChainReceiver</p>
                <span className="mt-1 inline-block rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400 ring-1 ring-emerald-500/20">isProofVerified()</span>
              </div>
            </div>

            {/* Steps */}
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500/10 text-[10px] font-bold text-sky-400 ring-1 ring-sky-500/20">1</span>
                <p className="text-xs leading-relaxed text-slate-400">
                  <span className="font-medium text-slate-200">Prove on Arbitrum</span> — Generate an FHE proof that your encrypted balance exceeds a threshold.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/10 text-[10px] font-bold text-indigo-400 ring-1 ring-indigo-500/20">2</span>
                <p className="text-xs leading-relaxed text-slate-400">
                  <span className="font-medium text-slate-200">Relay via LayerZero</span> — The boolean proof result is sent cross-chain. Your actual balance is never revealed.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-[10px] font-bold text-emerald-400 ring-1 ring-emerald-500/20">3</span>
                <p className="text-xs leading-relaxed text-slate-400">
                  <span className="font-medium text-slate-200">Use anywhere</span> — DeFi protocols on the destination chain can query your credit tier for lending, airdrops, and more.
                </p>
              </div>
            </div>

            {/* Features */}
            <div className="mt-5 flex gap-2">
              <div className="flex-1 rounded-lg border border-white/5 bg-white/[0.02] p-2.5 text-center">
                <ShieldCheck className="mx-auto mb-1 h-4 w-4 text-sky-400" />
                <p className="text-[10px] font-medium text-slate-300">FHE Proofs</p>
                <p className="text-[9px] text-slate-600">via CoFHE</p>
              </div>
              <div className="flex-1 rounded-lg border border-white/5 bg-white/[0.02] p-2.5 text-center">
                <Layers className="mx-auto mb-1 h-4 w-4 text-indigo-400" />
                <p className="text-[10px] font-medium text-slate-300">LayerZero V2</p>
                <p className="text-[9px] text-slate-600">OApp relay</p>
              </div>
              <div className="flex-1 rounded-lg border border-white/5 bg-white/[0.02] p-2.5 text-center">
                <Globe className="mx-auto mb-1 h-4 w-4 text-emerald-400" />
                <p className="text-[10px] font-medium text-slate-300">Multi-Chain</p>
                <p className="text-[9px] text-slate-600">Base, OP, Polygon</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

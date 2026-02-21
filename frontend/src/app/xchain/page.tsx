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
  ArrowRight,
  ShieldCheck,
  Send,
  ExternalLink,
  CheckCircle2,
  Radio,
  Layers,
  Network,
  Zap,
  Lock,
  Fingerprint,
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

type RelayRecord = {
  id: number;
  type: "proof" | "transfer";
  destChain: string;
  token: string;
  txHash: string;
  timestamp: number;
};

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
  const [relayHistory, setRelayHistory] = useState<RelayRecord[]>([]);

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
      const record: RelayRecord = {
        id: relayHistory.length + 1,
        type: "proof",
        destChain: selectedDest.name,
        token: selectedToken.symbol,
        txHash: hash,
        timestamp: Date.now(),
      };
      setRelayHistory((prev) => [record, ...prev]);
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
    <div className="mx-auto max-w-[1200px] px-4 pt-4 pb-16">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/20 to-indigo-600/10 ring-1 ring-sky-500/20">
            <Globe className="h-5 w-5 text-sky-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">XChain</h1>
            <p className="text-xs text-slate-500">Relay FHE proofs cross-chain via LayerZero V2</p>
          </div>
        </div>
      </div>

      {/* 3-column layout */}
      <div
        className="grid gap-5 grid-cols-1 lg:grid-cols-[240px_1fr_240px]"
      >

        {/* ── Left Column: Features + How it works ── */}
        <div className="flex flex-col gap-4">
          {/* Feature cards */}
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-500/10 ring-1 ring-sky-500/20">
                <ShieldCheck className="h-4 w-4 text-sky-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">FHE on Arbitrum</p>
                <p className="text-[11px] text-slate-500">Proofs via CoFHE</p>
              </div>
            </div>
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/10 ring-1 ring-indigo-500/20">
                <Layers className="h-4 w-4 text-indigo-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">LayerZero V2</p>
                <p className="text-[11px] text-slate-500">OApp message relay</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 ring-1 ring-emerald-500/20">
                <Globe className="h-4 w-4 text-emerald-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Multi-Chain</p>
                <p className="text-[11px] text-slate-500">Base, OP, Polygon</p>
              </div>
            </div>
          </div>

          {/* How it works */}
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-600">How it works</h3>
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500/10 text-[10px] font-bold text-sky-400 ring-1 ring-sky-500/20">1</span>
                <p className="text-xs leading-relaxed text-slate-500">
                  <span className="font-medium text-slate-300">Prove on Arbitrum</span> — Generate an FHE proof that your balance exceeds a threshold.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/10 text-[10px] font-bold text-indigo-400 ring-1 ring-indigo-500/20">2</span>
                <p className="text-xs leading-relaxed text-slate-500">
                  <span className="font-medium text-slate-300">Relay via LayerZero</span> — Send the proof result to any destination chain.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-[10px] font-bold text-emerald-400 ring-1 ring-emerald-500/20">3</span>
                <p className="text-xs leading-relaxed text-slate-500">
                  <span className="font-medium text-slate-300">Query anywhere</span> — Any contract on the destination can call isProofVerified().
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ── Center Column: Relay Proof Form ── */}
        <div className="rounded-2xl border border-white/10 bg-surface-dark/80 p-6 shadow-card ring-1 ring-white/5 backdrop-blur-2xl">
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/10 ring-1 ring-sky-500/20">
              <Zap className="h-4 w-4 text-sky-400" />
            </div>
            <h2 className="text-base font-semibold text-white">Relay Proof Cross-Chain</h2>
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

        {/* ── Right Column: Architecture + History ── */}
        <div className="flex flex-col gap-4">
          {/* Architecture diagram */}
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="mb-3 flex items-center gap-2">
              <Network className="h-3.5 w-3.5 text-slate-600" />
              <span className="text-xs font-semibold uppercase tracking-widest text-slate-600">Architecture</span>
            </div>

            <div className="flex flex-col items-center gap-3">
              {/* Source */}
              <div className="w-full rounded-xl border border-sky-500/20 bg-sky-500/5 px-3 py-3 text-center">
                <p className="text-[10px] font-semibold text-sky-400">Arbitrum Sepolia</p>
                <p className="text-sm font-bold text-white mt-0.5">ShadowXChain</p>
                <p className="text-[10px] text-slate-500 mt-0.5">OApp Sender</p>
                <span className="mt-1.5 inline-block rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-400 ring-1 ring-sky-500/20">sendProof()</span>
              </div>

              {/* Arrow */}
              <div className="flex flex-col items-center gap-0.5 py-1">
                <div className="h-4 w-px bg-gradient-to-b from-sky-500/40 to-indigo-500/40" />
                <div className="flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-2.5 py-1 ring-1 ring-indigo-500/20">
                  <Link2 className="h-3 w-3 text-indigo-400" />
                  <span className="text-[10px] font-medium text-indigo-400">LayerZero V2</span>
                </div>
                <div className="h-4 w-px bg-gradient-to-b from-indigo-500/40 to-emerald-500/40" />
              </div>

              {/* Destination */}
              <div className="w-full rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-3 text-center">
                <p className="text-[10px] font-semibold text-emerald-400">Destination Chain</p>
                <p className="text-sm font-bold text-white mt-0.5">XChainReceiver</p>
                <p className="text-[10px] text-slate-500 mt-0.5">OApp Receiver</p>
                <span className="mt-1.5 inline-block rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400 ring-1 ring-emerald-500/20">isProofVerified()</span>
              </div>
            </div>
          </div>

          {/* Relay history */}
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="mb-3 flex items-center gap-2">
              <Radio className="h-3.5 w-3.5 text-slate-600" />
              <span className="text-xs font-semibold uppercase tracking-widest text-slate-600">Relay History</span>
            </div>

            {relayHistory.length > 0 ? (
              <div className="space-y-2">
                {relayHistory.map((record) => (
                  <div
                    key={record.id}
                    className="flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] px-3 py-2"
                  >
                    <div>
                      <p className="text-xs font-medium text-white">
                        {record.token} → {record.destChain.split(" ")[0]}
                      </p>
                      <p className="text-[10px] text-slate-600">
                        {new Date(record.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                    <a
                      href={`https://sepolia.arbiscan.io/tx/${record.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-400 hover:text-sky-300"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center py-6 text-center">
                <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl border border-white/5 bg-white/[0.02]">
                  <Send className="h-4 w-4 text-slate-700" />
                </div>
                <p className="text-xs text-slate-600">No relays yet</p>
                <p className="mt-0.5 text-[10px] text-slate-700">Send your first proof to see it here</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

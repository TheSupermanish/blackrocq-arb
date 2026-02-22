"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAccount, useWriteContract, useReadContract, usePublicClient } from "wagmi";
import { parseEther, type Address, formatEther, createPublicClient, http } from "viem";
import { baseSepolia } from "viem/chains";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Button } from "@/components/Button";
import { AmountInput } from "@/components/AmountInput";
import { StepIndicator } from "@/components/StepIndicator";
import {
  getContracts,
  ShadowXChainABI,
  ShadowXChainReceiverABI,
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
  RefreshCw,
  ArrowDown,
  Clock,
  Eye,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useActivityStore } from "@/stores/useActivityStore";
import { extractRevertReason } from "@/lib/errors";
import { clsx } from "clsx";

// Destination chains — only Base Sepolia has a deployed receiver
type DestChain = {
  name: string;
  eid: number;
  explorer: string;
  receiverAddress?: Address;
  rpcUrl?: string;
  deployed: boolean;
};
const DEST_CHAINS: DestChain[] = [
  {
    name: "Base Sepolia",
    eid: 40245,
    explorer: "https://sepolia.basescan.org",
    receiverAddress: "0xa5c42C7eb5409D516C34c5CB030304A29c80A8aD",
    rpcUrl: "https://sepolia.base.org",
    deployed: true,
  },
  {
    name: "OP Sepolia",
    eid: 40232,
    explorer: "https://sepolia-optimism.etherscan.io",
    deployed: false,
  },
];

// Read-only viem client for querying Base Sepolia (no wallet needed)
const baseSepoliaClient = createPublicClient({
  chain: baseSepolia,
  transport: http("https://sepolia.base.org"),
});

type RelayStatus = "idle" | "proving" | "quoting" | "sending" | "confirming" | "done" | "failed";

export default function XChainPage() {
  const { isConnected, chain, address } = useAccount();
  const { tokens } = getContracts(chain?.id ?? 421614);
  const xchainAddress = getContracts(chain?.id ?? 421614).shadowXChain;
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();
  const { addActivity } = useActivityStore();

  // Proof relay state
  const [selectedToken, setSelectedToken] = useState<TokenInfo | null>(null);
  const [threshold, setThreshold] = useState("");
  const [selectedDest, setSelectedDest] = useState(DEST_CHAINS[0]);
  const [proofResult, setProofResult] = useState<boolean | null>(null);
  const [relayStatus, setRelayStatus] = useState<RelayStatus>("idle");
  const [lastTxHash, setLastTxHash] = useState<`0x${string}` | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);

  // Destination verification state
  const [destVerified, setDestVerified] = useState<boolean | null>(null);
  const [destTimestamp, setDestTimestamp] = useState<bigint | null>(null);
  const [destProofCount, setDestProofCount] = useState<number>(0);
  const [isCheckingDest, setIsCheckingDest] = useState(false);
  const [isPollingDest, setIsPollingDest] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Third-party verifier state — anyone can check any address
  const [verifierAddress, setVerifierAddress] = useState("");
  const [verifierToken, setVerifierToken] = useState<TokenInfo | null>(null);
  const [verifierThreshold, setVerifierThreshold] = useState("");
  const [verifierResult, setVerifierResult] = useState<{ verified: boolean; timestamp: bigint } | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  // Proof history for a wallet
  type ProofEntry = { user: Address; token: Address; threshold: bigint; result: boolean; timestamp: bigint; sourceChainEid: number };
  const [walletProofs, setWalletProofs] = useState<ProofEntry[]>([]);
  const [isLoadingProofs, setIsLoadingProofs] = useState(false);

  // Quote fee for sending proof
  const { data: feeData } = useReadContract({
    address: xchainAddress,
    abi: ShadowXChainABI,
    functionName: "quoteProof",
    args: selectedToken && threshold
      ? [
          selectedDest.eid,
          selectedToken.address,
          parseEther(threshold || "0"),
        ]
      : undefined,
    query: { enabled: !!selectedToken && !!threshold && !!address && selectedDest.deployed },
  });

  // Check destination chain for verified proof
  const checkDestination = useCallback(async () => {
    if (!address || !selectedToken || !threshold || !selectedDest.deployed || !selectedDest.receiverAddress) return;
    setIsCheckingDest(true);
    try {
      const thresholdWei = parseEther(threshold);
      const [proofResult, count] = await Promise.all([
        baseSepoliaClient.readContract({
          address: selectedDest.receiverAddress,
          abi: ShadowXChainReceiverABI,
          functionName: "isProofVerified",
          args: [address, selectedToken.address, thresholdWei],
        }) as Promise<readonly [boolean, bigint]>,
        baseSepoliaClient.readContract({
          address: selectedDest.receiverAddress,
          abi: ShadowXChainReceiverABI,
          functionName: "getProofCount",
        }) as Promise<bigint>,
      ]);
      setDestVerified(proofResult[0]);
      setDestTimestamp(proofResult[1]);
      setDestProofCount(Number(count));
    } catch {
      setDestVerified(null);
      setDestTimestamp(null);
    }
    setIsCheckingDest(false);
  }, [address, selectedToken, threshold, selectedDest]);

  // Third-party verification — anyone can query any address's proof
  const handleVerify = useCallback(async () => {
    if (!verifierAddress || !verifierToken || !verifierThreshold || !selectedDest.receiverAddress) return;
    setIsVerifying(true);
    setVerifierResult(null);
    try {
      const result = await baseSepoliaClient.readContract({
        address: selectedDest.receiverAddress,
        abi: ShadowXChainReceiverABI,
        functionName: "isProofVerified",
        args: [verifierAddress as Address, verifierToken.address, parseEther(verifierThreshold)],
      }) as readonly [boolean, bigint];
      setVerifierResult({ verified: result[0], timestamp: result[1] });
    } catch {
      setVerifierResult({ verified: false, timestamp: BigInt(0) });
    }
    setIsVerifying(false);
  }, [verifierAddress, verifierToken, verifierThreshold, selectedDest]);

  // Fetch all proofs for a given wallet from the receiver contract
  const fetchProofHistory = useCallback(async (walletAddr: Address) => {
    if (!selectedDest.receiverAddress) return;
    setIsLoadingProofs(true);
    try {
      const count = await baseSepoliaClient.readContract({
        address: selectedDest.receiverAddress,
        abi: ShadowXChainReceiverABI,
        functionName: "getProofCount",
      }) as bigint;

      const entries: ProofEntry[] = [];
      for (let i = 0; i < Number(count); i++) {
        const proof = await baseSepoliaClient.readContract({
          address: selectedDest.receiverAddress,
          abi: ShadowXChainReceiverABI,
          functionName: "proofs",
          args: [BigInt(i)],
        }) as [Address, Address, bigint, boolean, bigint, number];

        if (proof[0].toLowerCase() === walletAddr.toLowerCase()) {
          entries.push({
            user: proof[0],
            token: proof[1],
            threshold: proof[2],
            result: proof[3],
            timestamp: proof[4],
            sourceChainEid: proof[5],
          });
        }
      }
      setWalletProofs(entries);
    } catch {
      setWalletProofs([]);
    }
    setIsLoadingProofs(false);
  }, [selectedDest]);

  // Auto-fetch proof history when verifier address changes
  useEffect(() => {
    if (verifierAddress && verifierAddress.length === 42 && selectedDest.deployed) {
      fetchProofHistory(verifierAddress as Address);
    } else {
      setWalletProofs([]);
    }
  }, [verifierAddress, selectedDest, fetchProofHistory]);

  // Auto-poll destination after relay succeeds
  useEffect(() => {
    if (relayStatus === "done" && selectedDest.deployed) {
      setIsPollingDest(true);
      // Immediate check + poll every 5s
      checkDestination();
      pollRef.current = setInterval(checkDestination, 5000);
      return () => {
        if (pollRef.current) clearInterval(pollRef.current);
      };
    }
  }, [relayStatus, checkDestination, selectedDest.deployed]);

  // Stop polling once verified
  useEffect(() => {
    if (destVerified && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
      setIsPollingDest(false);
    }
  }, [destVerified]);

  // Always fetch proof count when dest chain is selected
  useEffect(() => {
    if (!selectedDest.deployed || !selectedDest.receiverAddress) return;
    baseSepoliaClient.readContract({
      address: selectedDest.receiverAddress,
      abi: ShadowXChainReceiverABI,
      functionName: "getProofCount",
    }).then((count) => setDestProofCount(Number(count as bigint))).catch(() => {});
  }, [selectedDest]);

  // Check destination when token/threshold change
  useEffect(() => {
    if (selectedToken && threshold && address && selectedDest.deployed) {
      checkDestination();
    } else {
      setDestVerified(null);
      setDestTimestamp(null);
    }
  }, [selectedToken?.address, threshold, address, selectedDest.eid]);

  const handleRelayProof = async () => {
    if (!selectedToken || !threshold || !address || !publicClient) return;

    try {
      // Reset destination state
      setDestVerified(null);
      setDestTimestamp(null);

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

      // Poll for proof result — CoFHE decryption can take several minutes on testnet
      let proved: boolean | null = null;
      for (let i = 0; i < 100; i++) {
        try {
          const result = await publicClient.readContract({
            address: selectedToken.address,
            abi: EncryptedERC20ABI,
            functionName: "getVerifiedProof",
            args: [address, thresholdWei],
          }) as [boolean, boolean];
          if (result[1]) { // decryption ready
            proved = result[0];
            break;
          }
        } catch { /* not ready yet */ }
        await new Promise((r) => setTimeout(r, 3000));
      }

      if (proved === null) {
        throw new Error("FHE proof decryption timed out — try again in a moment");
      }

      setProofResult(proved);

      if (!proved) {
        setRelayStatus("idle");
        toast.error("Proof not met — your balance is below the threshold. Nothing to relay.");
        return;
      }

      // Step 2: Relay proof via LayerZero
      setRelayStatus("sending");

      const fee = (feeData as { nativeFee: bigint } | undefined)?.nativeFee ?? BigInt(0);

      const hash = await writeContractAsync({
        address: xchainAddress,
        abi: ShadowXChainABI,
        functionName: "sendProof",
        args: [
          selectedDest.eid,
          selectedToken.address,
          thresholdWei,
        ],
        value: fee,
      });

      setLastTxHash(hash);
      setRelayStatus("confirming");

      await publicClient.waitForTransactionReceipt({ hash });

      setRelayStatus("done");
      addActivity({ type: "proof_relayed", txHash: hash, tokenSymbol: selectedToken?.symbol });
      toast.success(`Proof relayed to ${selectedDest.name} via LayerZero!`);
    } catch (err) {
      console.error("Relay failed:", err);
      setRelayStatus("failed");
      toast.error(extractRevertReason(err));
    }
  };

  const nativeFee = (feeData as { nativeFee: bigint } | undefined)?.nativeFee;
  const isProcessing = relayStatus === "proving" || relayStatus === "sending" || relayStatus === "confirming";

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-6">
        <div className="mb-2 flex h-20 w-20 items-center justify-center rounded-2xl border border-zinc-800/60 bg-zinc-900/50">
          <Globe className="h-9 w-9 text-slate-600" />
        </div>
        <h1 className="text-2xl font-bold text-white">Cross-Chain Proof Relay</h1>
        <p className="max-w-sm text-center text-sm text-slate-500">
          Prove your encrypted balance on Arbitrum and relay it to other chains — without revealing the actual amount.
        </p>
        <ConnectButton />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-6rem)] w-full flex-col items-center justify-center py-8">
      <div className="w-full max-w-[480px] space-y-3">

        {/* ─── SOURCE: Relay Card (Arbitrum Sepolia) ─── */}
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <div className="mb-1 flex items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Arbitrum Sepolia
            </span>
            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] font-medium text-zinc-500">Source</span>
          </div>
          <div className="mb-5 flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 ring-1 ring-zinc-700">
              <Zap className="h-4 w-4 text-zinc-400" />
            </div>
            <h2 className="flex-1 text-base font-semibold text-white">Relay Proof Cross-Chain</h2>
            <button
              onClick={() => setInfoOpen(true)}
              className="rounded-full p-1.5 text-slate-500 transition-colors hover:bg-zinc-800/50 hover:text-white"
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
                    onClick={() => c.deployed && setSelectedDest(c)}
                    className={clsx(
                      "relative flex-1 rounded-xl border px-3 py-2.5 text-sm font-medium transition-all duration-200",
                      !c.deployed && "cursor-not-allowed opacity-40",
                      selectedDest.eid === c.eid && c.deployed
                        ? "border-zinc-600 bg-zinc-800 text-white"
                        : "border-zinc-800/80 bg-zinc-900/50 text-slate-500 hover:border-zinc-700 hover:text-slate-300"
                    )}
                    disabled={!c.deployed}
                  >
                    {c.name}
                    {!c.deployed && (
                      <span className="absolute -right-1 -top-1 rounded-full bg-zinc-800 px-1.5 py-0.5 text-[8px] font-medium text-zinc-500 ring-1 ring-zinc-700">
                        Soon
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Token */}
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-500">Token</label>
              <select
                value={selectedToken?.symbol ?? ""}
                onChange={(e) => {
                  const token = tokens.find((t) => t.symbol === e.target.value);
                  if (token) {
                    setSelectedToken(token);
                    setRelayStatus("idle");
                    setProofResult(null);
                  }
                }}
                className="w-full rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-4 py-3 text-sm text-white outline-none transition-all hover:border-zinc-700 focus:border-zinc-600"
              >
                <option value="" disabled>Select encrypted token</option>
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
                setProofResult(null);
              }}
              placeholder="0.0"
              label="Proof threshold"
            />

            {/* Proof result */}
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
              <div className="rounded-xl border border-zinc-800/60 bg-zinc-900/50 p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-500">LayerZero fee</span>
                  <span className="font-medium text-white">{formatEther(nativeFee)} ETH</span>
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
                  label="Generating FHE compliance proof"
                  status={relayStatus === "proving" ? "active" : "done"}
                />
                <StepIndicator
                  label="Relaying proof via LayerZero"
                  status={relayStatus === "sending" ? "active" : relayStatus === "proving" ? "pending" : "done"}
                />
                <StepIndicator
                  label={`Confirming on Arbitrum`}
                  status={relayStatus === "confirming" ? "active" : "pending"}
                />
              </div>
            )}

            {/* CTA */}
            <Button
              className="w-full"
              size="lg"
              onClick={handleRelayProof}
              disabled={!selectedToken || !threshold || isProcessing || !selectedDest.deployed}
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

            {/* Tx links */}
            {lastTxHash && (
              <div className="flex flex-col gap-1.5">
                <a
                  href={`https://sepolia.arbiscan.io/tx/${lastTxHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-zinc-400 hover:underline"
                >
                  View on Arbiscan <ExternalLink className="h-3 w-3" />
                </a>
                <a
                  href={`https://testnet.layerzeroscan.com/tx/${lastTxHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-zinc-400 hover:underline"
                >
                  Track on LayerZero Scan <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>
        </div>

        {/* ─── Arrow connector ─── */}
        <div className="flex justify-center">
          <div className="flex flex-col items-center gap-0.5">
            <div className="h-2 w-px bg-zinc-700" />
            <div className="flex items-center gap-1.5 rounded-full bg-zinc-900 px-2.5 py-1 ring-1 ring-zinc-800">
              <Link2 className="h-3 w-3 text-zinc-500" />
              <span className="text-[10px] font-medium text-zinc-500">LayerZero V2</span>
            </div>
            <ArrowDown className="h-3.5 w-3.5 text-zinc-600" />
          </div>
        </div>

        {/* ─── DESTINATION: Verification Panel (Base Sepolia) ─── */}
        {selectedDest.deployed && (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
            <div className="mb-1 flex items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                {selectedDest.name}
              </span>
              <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] font-medium text-zinc-500">Destination</span>
            </div>
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 ring-1 ring-zinc-700">
                <Globe className="h-4 w-4 text-zinc-400" />
              </div>
              <h2 className="flex-1 text-base font-semibold text-white">Verification Status</h2>
              <button
                onClick={checkDestination}
                disabled={isCheckingDest || !selectedToken || !threshold}
                className="flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-400 transition-all hover:border-zinc-700 hover:text-white disabled:opacity-40"
              >
                <RefreshCw className={clsx("h-3 w-3", isCheckingDest && "animate-spin")} />
                Refresh
              </button>
            </div>

            {/* Proof count badge */}
            <div className="mb-4 flex items-center justify-between rounded-xl border border-zinc-800/60 bg-zinc-900/30 px-4 py-2.5">
              <span className="text-xs text-slate-500">Total proofs received</span>
              <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-xs font-bold text-white ring-1 ring-zinc-700">
                {destProofCount}
              </span>
            </div>

            {/* Verification result */}
            {!selectedToken || !threshold ? (
              <div className="rounded-xl border border-zinc-800/40 bg-zinc-900/20 px-4 py-6 text-center">
                <Globe className="mx-auto mb-2 h-6 w-6 text-zinc-700" />
                <p className="text-xs text-zinc-600">
                  Select a token and threshold above to check verification status
                </p>
              </div>
            ) : destVerified === null && !isCheckingDest && !isPollingDest ? (
              <div className="rounded-xl border border-zinc-800/40 bg-zinc-900/20 px-4 py-6 text-center">
                <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-zinc-600" />
                <p className="text-sm font-medium text-zinc-400">No proof found</p>
                <p className="mt-1 text-xs text-zinc-600">
                  {selectedToken.symbol} with threshold {threshold} has not been relayed to {selectedDest.name} yet
                </p>
              </div>
            ) : isPollingDest && !destVerified ? (
              <div className="rounded-xl border border-amber-500/15 bg-amber-500/5 px-4 py-5 text-center">
                <div className="mx-auto mb-2 h-6 w-6 animate-spin rounded-full border-2 border-amber-500/30 border-t-amber-400" />
                <p className="text-sm font-medium text-amber-400">Waiting for LayerZero delivery...</p>
                <p className="mt-1 text-xs text-amber-400/60">
                  Polling {selectedDest.name} every 5s — this usually takes 1-2 minutes
                </p>
              </div>
            ) : destVerified ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-4">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                    <div>
                      <p className="text-sm font-semibold text-emerald-400">Proof Verified on {selectedDest.name}</p>
                      <p className="mt-0.5 text-xs text-emerald-400/60">
                        {selectedToken.symbol} balance &ge; {threshold} — confirmed true
                      </p>
                    </div>
                  </div>
                  {destTimestamp && destTimestamp > BigInt(0) && (
                    <div className="mt-3 flex items-center gap-1.5 text-xs text-emerald-400/50">
                      <Clock className="h-3 w-3" />
                      <span>Received {new Date(Number(destTimestamp) * 1000).toLocaleString()}</span>
                    </div>
                  )}
                </div>

                {/* What this enables */}
                <div className="rounded-xl border border-zinc-800/40 bg-zinc-900/20 p-3.5">
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    What this enables on {selectedDest.name}
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-start gap-2">
                      <div className="mt-1 h-1 w-1 rounded-full bg-zinc-600" />
                      <p className="text-xs text-zinc-400">
                        DeFi protocols can call <code className="rounded bg-zinc-800 px-1 py-0.5 text-[10px] text-zinc-300">isProofVerified()</code> to gate access
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="mt-1 h-1 w-1 rounded-full bg-zinc-600" />
                      <p className="text-xs text-zinc-400">
                        Lending protocols can verify credit-worthiness without seeing your balance
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="mt-1 h-1 w-1 rounded-full bg-zinc-600" />
                      <p className="text-xs text-zinc-400">
                        Airdrop contracts can verify eligibility across chains privately
                      </p>
                    </div>
                  </div>
                </div>

                {/* Contract address link */}
                {selectedDest.receiverAddress && (
                  <a
                    href={`${selectedDest.explorer}/address/${selectedDest.receiverAddress}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300 hover:underline"
                  >
                    View receiver contract on {selectedDest.name} <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-zinc-800/40 bg-zinc-900/20 px-4 py-6 text-center">
                <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-zinc-600" />
                <p className="text-sm font-medium text-zinc-400">No proof found</p>
                <p className="mt-1 text-xs text-zinc-600">
                  {selectedToken.symbol} with threshold {threshold} has not been relayed to {selectedDest.name} yet
                </p>
              </div>
            )}
          </div>
        )}

        {/* ─── VERIFIER: Third-Party Proof Checker ─── */}
        {selectedDest.deployed && (
          <div className="rounded-2xl border border-dashed border-zinc-700/60 bg-zinc-950/50 p-6">
            <div className="mb-1 flex items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Public Verifier
              </span>
              <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-medium text-amber-500/80">Anyone</span>
            </div>
            <div className="mb-1 flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800 ring-1 ring-zinc-700">
                <Eye className="h-4 w-4 text-zinc-400" />
              </div>
              <h2 className="flex-1 text-base font-semibold text-white">Verify Any Address</h2>
            </div>
            <p className="mb-4 text-xs text-zinc-500">
              This is what a DeFi protocol on {selectedDest.name} sees. Enter any wallet address to check their compliance proof — no private data is revealed.
            </p>

            <div className="space-y-3">
              {/* Address input */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-500">Wallet address to verify</label>
                <input
                  type="text"
                  value={verifierAddress}
                  onChange={(e) => { setVerifierAddress(e.target.value); setVerifierResult(null); }}
                  placeholder="0x..."
                  className="w-full rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-4 py-2.5 font-mono text-xs text-white outline-none transition-all placeholder:text-zinc-600 hover:border-zinc-700 focus:border-zinc-600"
                />
                {address && !verifierAddress && (
                  <button
                    onClick={() => setVerifierAddress(address)}
                    className="mt-1 text-[11px] text-zinc-500 hover:text-zinc-300"
                  >
                    Use my address ({address.slice(0, 6)}...{address.slice(-4)})
                  </button>
                )}
              </div>

              {/* Token + threshold inline */}
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="mb-1.5 block text-xs font-medium text-slate-500">Token</label>
                  <select
                    value={verifierToken?.symbol ?? ""}
                    onChange={(e) => {
                      const t = tokens.find((tk) => tk.symbol === e.target.value);
                      if (t) { setVerifierToken(t); setVerifierResult(null); }
                    }}
                    className="w-full rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3 py-2.5 text-xs text-white outline-none hover:border-zinc-700 focus:border-zinc-600"
                  >
                    <option value="" disabled>Token</option>
                    {tokens.map((t) => (
                      <option key={t.symbol} value={t.symbol}>{t.symbol}</option>
                    ))}
                  </select>
                </div>
                <div className="flex-1">
                  <label className="mb-1.5 block text-xs font-medium text-slate-500">Threshold</label>
                  <input
                    type="text"
                    value={verifierThreshold}
                    onChange={(e) => { setVerifierThreshold(e.target.value); setVerifierResult(null); }}
                    placeholder="0.0"
                    className="w-full rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3 py-2.5 text-xs text-white outline-none placeholder:text-zinc-600 hover:border-zinc-700 focus:border-zinc-600"
                  />
                </div>
              </div>

              {/* Verify button */}
              <button
                onClick={handleVerify}
                disabled={!verifierAddress || !verifierToken || !verifierThreshold || isVerifying}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 py-2.5 text-sm font-medium text-white transition-all hover:border-zinc-600 hover:bg-zinc-700 disabled:opacity-40"
              >
                {isVerifying ? (
                  <>
                    <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Querying {selectedDest.name}...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Check Proof on {selectedDest.name}
                  </>
                )}
              </button>

              {/* Verifier result */}
              {verifierResult && (
                <div className={clsx(
                  "rounded-xl border px-4 py-3",
                  verifierResult.verified
                    ? "border-emerald-500/20 bg-emerald-500/5"
                    : "border-red-500/20 bg-red-500/5"
                )}>
                  <div className="flex items-center gap-2.5">
                    {verifierResult.verified ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0 text-red-400" />
                    )}
                    <div>
                      <p className={clsx("text-sm font-semibold", verifierResult.verified ? "text-emerald-400" : "text-red-400")}>
                        {verifierResult.verified ? "Proof Verified" : "No Valid Proof"}
                      </p>
                      <p className={clsx("mt-0.5 font-mono text-[10px]", verifierResult.verified ? "text-emerald-400/50" : "text-red-400/50")}>
                        isProofVerified({verifierAddress.slice(0, 6)}...{verifierAddress.slice(-4)}, {verifierToken?.symbol}, {verifierThreshold}) = {verifierResult.verified.toString()}
                      </p>
                    </div>
                  </div>
                  {verifierResult.verified && verifierResult.timestamp > BigInt(0) && (
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-400/40">
                      <Clock className="h-3 w-3" />
                      <span>Verified at {new Date(Number(verifierResult.timestamp) * 1000).toLocaleString()}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Proof History for wallet */}
              {verifierAddress && verifierAddress.length === 42 && (
                <div className="rounded-xl border border-zinc-800/60 bg-zinc-900/20 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      Proof History
                    </p>
                    <button
                      onClick={() => fetchProofHistory(verifierAddress as Address)}
                      disabled={isLoadingProofs}
                      className="flex items-center gap-1 text-[10px] text-zinc-500 hover:text-zinc-300 disabled:opacity-40"
                    >
                      <RefreshCw className={clsx("h-2.5 w-2.5", isLoadingProofs && "animate-spin")} />
                      Refresh
                    </button>
                  </div>
                  {isLoadingProofs ? (
                    <div className="flex items-center justify-center gap-2 py-4">
                      <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-zinc-500 border-t-transparent" />
                      <span className="text-xs text-zinc-500">Loading proofs...</span>
                    </div>
                  ) : walletProofs.length === 0 ? (
                    <p className="py-3 text-center text-xs text-zinc-600">No proofs found for this wallet</p>
                  ) : (
                    <div className="space-y-2">
                      {walletProofs.map((p, i) => {
                        const tokenInfo = tokens.find((t) => t.address.toLowerCase() === p.token.toLowerCase());
                        return (
                          <div key={i} className={clsx(
                            "flex items-center justify-between rounded-lg border px-3 py-2",
                            p.result
                              ? "border-emerald-500/10 bg-emerald-500/5"
                              : "border-red-500/10 bg-red-500/5"
                          )}>
                            <div className="flex items-center gap-2">
                              {p.result ? (
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                              ) : (
                                <XCircle className="h-3.5 w-3.5 text-red-400" />
                              )}
                              <div>
                                <p className="text-xs font-medium text-white">
                                  {tokenInfo?.symbol ?? `${p.token.slice(0, 6)}...`} &ge; {formatEther(p.threshold)}
                                </p>
                                <p className="text-[10px] text-zinc-500">
                                  {new Date(Number(p.timestamp) * 1000).toLocaleString()}
                                </p>
                              </div>
                            </div>
                            <span className={clsx(
                              "rounded-full px-2 py-0.5 text-[9px] font-bold",
                              p.result ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"
                            )}>
                              {p.result ? "PASS" : "FAIL"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Info Modal */}
      {infoOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/70"
            onClick={() => setInfoOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">How Cross-Chain Proof Relay Works</h3>
              <button
                onClick={() => setInfoOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-zinc-800/50 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Architecture */}
            <div className="mb-5 flex flex-col items-center gap-2.5">
              <div className="w-full rounded-xl border border-zinc-700 bg-zinc-900/50 px-3 py-2.5 text-center">
                <p className="text-[10px] font-semibold text-zinc-400">Arbitrum Sepolia</p>
                <p className="text-sm font-bold text-white">ShadowXChain</p>
                <span className="mt-1 inline-block rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-400 ring-1 ring-zinc-700">sendProof()</span>
              </div>
              <div className="flex flex-col items-center gap-0.5">
                <div className="h-3 w-px bg-zinc-700" />
                <div className="flex items-center gap-1.5 rounded-full bg-zinc-800 px-2.5 py-1 ring-1 ring-zinc-700">
                  <Link2 className="h-3 w-3 text-zinc-400" />
                  <span className="text-[10px] font-medium text-zinc-400">LayerZero V2</span>
                </div>
                <div className="h-3 w-px bg-zinc-700" />
              </div>
              <div className="w-full rounded-xl border border-zinc-700 bg-zinc-900/50 px-3 py-2.5 text-center">
                <p className="text-[10px] font-semibold text-zinc-400">Base Sepolia</p>
                <p className="text-sm font-bold text-white">XChainReceiver</p>
                <span className="mt-1 inline-block rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-400 ring-1 ring-zinc-700">isProofVerified()</span>
              </div>
            </div>

            {/* Steps */}
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[10px] font-bold text-zinc-400 ring-1 ring-zinc-700">1</span>
                <p className="text-xs leading-relaxed text-slate-400">
                  <span className="font-medium text-slate-200">Prove on Arbitrum</span> — Generate an FHE proof that your encrypted balance exceeds a threshold. The proof is computed on-chain using homomorphic encryption.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[10px] font-bold text-zinc-400 ring-1 ring-zinc-700">2</span>
                <p className="text-xs leading-relaxed text-slate-400">
                  <span className="font-medium text-slate-200">Relay via LayerZero</span> — Only the boolean result (true/false) is sent cross-chain. Your actual balance is never revealed.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-[10px] font-bold text-zinc-400 ring-1 ring-zinc-700">3</span>
                <p className="text-xs leading-relaxed text-slate-400">
                  <span className="font-medium text-slate-200">Verify anywhere</span> — Any contract on the destination chain can call <code className="rounded bg-zinc-800 px-1 text-[10px] text-zinc-300">isProofVerified()</code> to check your compliance status for lending, airdrops, or gated access.
                </p>
              </div>
            </div>

            {/* Features */}
            <div className="mt-5 flex gap-2">
              <div className="flex-1 rounded-lg border border-zinc-800/60 bg-zinc-900/50 p-2.5 text-center">
                <ShieldCheck className="mx-auto mb-1 h-4 w-4 text-zinc-400" />
                <p className="text-[10px] font-medium text-slate-300">FHE Proofs</p>
                <p className="text-[9px] text-slate-600">via Fhenix CoFHE</p>
              </div>
              <div className="flex-1 rounded-lg border border-zinc-800/60 bg-zinc-900/50 p-2.5 text-center">
                <Layers className="mx-auto mb-1 h-4 w-4 text-zinc-400" />
                <p className="text-[10px] font-medium text-slate-300">LayerZero V2</p>
                <p className="text-[9px] text-slate-600">OApp relay</p>
              </div>
              <div className="flex-1 rounded-lg border border-zinc-800/60 bg-zinc-900/50 p-2.5 text-center">
                <Globe className="mx-auto mb-1 h-4 w-4 text-zinc-400" />
                <p className="text-[10px] font-medium text-slate-300">Trustless</p>
                <p className="text-[9px] text-slate-600">Proof read on-chain</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

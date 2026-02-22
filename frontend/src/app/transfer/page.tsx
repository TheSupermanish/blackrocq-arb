"use client";

import { useState } from "react";
import { useAccount, useWriteContract, usePublicClient } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { parseEther, type Address } from "viem";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { TokenSelect } from "@/components/TokenSelect";
import { AmountInput } from "@/components/AmountInput";
import { StepIndicator } from "@/components/StepIndicator";
import { TabGroup } from "@/components/TabGroup";
import {
  getContracts,
  ShadowTransferABI,
  type TokenInfo,
} from "@/config/contracts";
import { useCofhe } from "@/hooks/useCofhe";
import { Send, Download, Lock, ExternalLink, CheckCircle2, RefreshCw, Inbox, AlertTriangle, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { extractRevertReason } from "@/lib/errors";
import { useActivityStore } from "@/stores/useActivityStore";
import { useIncomingTransfers, type IncomingTransfer } from "@/hooks/useIncomingTransfers";
import { useOutgoingTransfers, type OutgoingTransfer } from "@/hooks/useOutgoingTransfers";

type TxStep = "idle" | "encrypting" | "submitting" | "confirming" | "done";

const TABS = [
  { key: "send", label: "Send", icon: <Send className="h-4 w-4" /> },
  { key: "claim", label: "Claim", icon: <Download className="h-4 w-4" /> },
];

export default function TransferPage() {
  const { isConnected, chain, address } = useAccount();
  const { tokens, shadowTransfer } = getContracts(chain?.id ?? 421614);
  const { encrypt128 } = useCofhe();
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();

  const { addActivity } = useActivityStore();
  const [tab, setTab] = useState<"send" | "claim">("send");
  const [selectedToken, setSelectedToken] = useState<TokenInfo | null>(null);
  const [receiver, setReceiver] = useState("");
  const [amount, setAmount] = useState("");
  const [txStep, setTxStep] = useState<TxStep>("idle");
  const [lastTxHash, setLastTxHash] = useState<string | null>(null);

  const {
    transfers: incomingTransfers,
    isLoading: transfersLoading,
    error: transfersError,
    refetch: refetchTransfers,
  } = useIncomingTransfers();

  const {
    transfers: outgoingTransfers,
    isLoading: outgoingLoading,
    error: outgoingError,
    refetch: refetchOutgoing,
  } = useOutgoingTransfers();

  const handleSend = async () => {
    if (!selectedToken || !receiver || !amount || !address || !publicClient) return;

    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      toast.error("Enter a valid amount");
      return;
    }

    if (!receiver.startsWith("0x") || receiver.length !== 42) {
      toast.error("Enter a valid Ethereum address");
      return;
    }

    try {
      setTxStep("encrypting");
      const amountWei = parseEther(amount);
      const encrypted = await encrypt128(amountWei);

      setTxStep("submitting");
      const gasEstimate = await publicClient.estimateContractGas({
        address: shadowTransfer,
        abi: ShadowTransferABI,
        functionName: "createTransfer",
        args: [receiver as Address, selectedToken.address, encrypted],
        account: address,
      });
      const hash = await writeContractAsync({
        address: shadowTransfer,
        abi: ShadowTransferABI,
        functionName: "createTransfer",
        args: [receiver as Address, selectedToken.address, encrypted],
        gas: gasEstimate * BigInt(150) / BigInt(100),
      });

      setLastTxHash(hash);

      setTxStep("confirming");
      await publicClient.waitForTransactionReceipt({ hash });

      addActivity({ type: "transfer_sent", txHash: hash, tokenSymbol: selectedToken.symbol, counterparty: receiver });
      setTxStep("done");
      toast.success("Transfer created! The receiver can claim it from their Claim tab.");
      setAmount("");
      setReceiver("");
      refetchOutgoing();
    } catch (err) {
      console.error("Transfer failed:", err);
      toast.error(extractRevertReason(err));
      setTxStep("idle");
    }
  };

  const handleClaimById = async (id: bigint) => {
    try {
      setTxStep("submitting");
      await publicClient!.simulateContract({
        address: shadowTransfer,
        abi: ShadowTransferABI,
        functionName: "claimTransfer",
        args: [id],
        account: address,
      });
      const hash = await writeContractAsync({
        address: shadowTransfer,
        abi: ShadowTransferABI,
        functionName: "claimTransfer",
        args: [id],
      });

      setLastTxHash(hash);
      addActivity({ type: "transfer_claimed", txHash: hash, transferId: id.toString() });
      setTxStep("done");
      toast.success(`Transfer #${id} claimed! Tx: ${hash.slice(0, 10)}...`);
      refetchTransfers();
    } catch (err) {
      console.error("Claim failed:", err);
      toast.error(extractRevertReason(err));
      setTxStep("idle");
    }
  };

  const handleRevert = async (id: bigint) => {
    try {
      setTxStep("submitting");
      await publicClient!.simulateContract({
        address: shadowTransfer,
        abi: ShadowTransferABI,
        functionName: "revertTransfer",
        args: [id],
        account: address,
      });
      const hash = await writeContractAsync({
        address: shadowTransfer,
        abi: ShadowTransferABI,
        functionName: "revertTransfer",
        args: [id],
      });

      setLastTxHash(hash);
      addActivity({ type: "transfer_reverted", txHash: hash, transferId: id.toString() });
      setTxStep("done");
      toast.success(`Transfer #${id} reverted! Tokens returned to your balance.`);
      refetchOutgoing();
    } catch (err) {
      console.error("Revert failed:", err);
      toast.error(extractRevertReason(err));
      setTxStep("idle");
    }
  };

  const isProcessing = txStep !== "idle" && txStep !== "done";

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-6">
        <h1 className="text-3xl font-bold">Connect to Transfer</h1>
        <ConnectButton />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-6rem)] w-full flex-col items-center justify-center py-8">
      <div className="w-full max-w-[480px] space-y-4">
      <Card className="p-8">
        <h2 className="mb-2 text-xl font-bold">Secure Transfer</h2>
        <p className="mb-6 text-sm text-zinc-500">
          Send tokens privately via encrypted escrow on-chain.
        </p>

        <TabGroup
          tabs={TABS}
          activeKey={tab}
          onChange={(key) => {
            setTab(key as "send" | "claim");
            setTxStep("idle");
            setLastTxHash(null);
            if (key === "claim") refetchTransfers();
          }}
        />

        <div className="mt-6">
          {tab === "send" ? (
            <div className="flex flex-col gap-4">
              <TokenSelect
                tokens={tokens}
                selected={selectedToken}
                onChange={setSelectedToken}
                label="Token"
              />
              <div>
                <label className="mb-2 block text-xs font-medium text-zinc-500">
                  Receiver Address
                </label>
                <input
                  type="text"
                  value={receiver}
                  onChange={(e) => setReceiver(e.target.value)}
                  placeholder="0x..."
                  className="w-full rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-sm text-zinc-300 outline-none transition-all placeholder:text-zinc-500/40 hover:border-zinc-700 focus:border-zinc-800"
                />
              </div>
              <AmountInput
                value={amount}
                onChange={setAmount}
                label="Amount (will be encrypted)"
              />

              {txStep !== "idle" && (
                <div className="space-y-2">
                  <StepIndicator label="Encrypting with FHE" status={txStep === "encrypting" ? "active" : "done"} />
                  <StepIndicator label="Submitting transaction" status={txStep === "submitting" ? "active" : txStep === "encrypting" ? "pending" : "done"} />
                  <StepIndicator label="Waiting for confirmation" status={txStep === "confirming" ? "active" : txStep === "done" ? "done" : "pending"} />
                </div>
              )}

              <div className="flex items-center gap-2 rounded-2xl bg-zinc-900/60 p-3 text-xs text-zinc-500">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>Amount is FHE-encrypted. Only sender and receiver can decrypt.</span>
              </div>
              <Button
                className="w-full"
                size="lg"
                onClick={handleSend}
                disabled={!selectedToken || !receiver || !amount || isProcessing}
              >
                {isProcessing ? (
                  <span className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    {txStep === "encrypting" && "Encrypting..."}
                    {txStep === "submitting" && "Confirm in wallet..."}
                    {txStep === "confirming" && "Confirming..."}
                  </span>
                ) : (
                  "Send Private Transfer"
                )}
              </Button>

              {/* Sent Transfers Section */}
              <div className="mt-2">
                <div className="flex items-center gap-3 mb-3">
                  <div className="h-px flex-1 bg-white/5" />
                  <span className="text-xs text-zinc-500">sent transfers</span>
                  <div className="h-px flex-1 bg-white/5" />
                </div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-medium">Your Sent Transfers</h3>
                  <button
                    onClick={() => refetchOutgoing()}
                    disabled={outgoingLoading}
                    className="rounded-full p-1.5 text-zinc-500 transition-colors hover:text-zinc-300 hover:bg-zinc-800/50"
                  >
                    <RefreshCw className={`h-4 w-4 ${outgoingLoading ? "animate-spin" : ""}`} />
                  </button>
                </div>

                {outgoingLoading ? (
                  <div className="space-y-2">
                    {[0, 1].map((i) => (
                      <div
                        key={i}
                        className="h-12 animate-pulse rounded-2xl bg-zinc-900/60"
                      />
                    ))}
                  </div>
                ) : outgoingError ? (
                  <div className="flex items-start gap-2 rounded-2xl border border-red-900/30 bg-red-950/20 p-3 text-sm text-red-400">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>Failed to load sent transfers. Try refreshing.</span>
                  </div>
                ) : outgoingTransfers.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-2xl border border-zinc-800/60 py-6 text-zinc-500">
                    <Send className="h-8 w-8" />
                    <p className="text-sm">No sent transfers yet</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {outgoingTransfers.map((t) => (
                      <OutgoingTransferRow
                        key={t.transferId.toString()}
                        transfer={t}
                        onRevert={handleRevert}
                        disabled={isProcessing}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="text-sm font-medium">Incoming Transfers</h3>
                  <button
                    onClick={() => refetchTransfers()}
                    disabled={transfersLoading}
                    className="rounded-full p-1.5 text-zinc-500 transition-colors hover:text-zinc-300 hover:bg-zinc-800/50"
                  >
                    <RefreshCw className={`h-4 w-4 ${transfersLoading ? "animate-spin" : ""}`} />
                  </button>
                </div>

                {transfersLoading ? (
                  <div className="space-y-2">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="h-12 animate-pulse rounded-2xl bg-zinc-900/60"
                      />
                    ))}
                  </div>
                ) : transfersError ? (
                  <div className="flex items-start gap-2 rounded-2xl border border-red-900/30 bg-red-950/20 p-3 text-sm text-red-400">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>Failed to load incoming transfers. Try refreshing.</span>
                  </div>
                ) : incomingTransfers.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 rounded-2xl border border-zinc-800/60 py-6 text-zinc-500">
                    <Inbox className="h-8 w-8" />
                    <p className="text-sm">No incoming transfers found</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {incomingTransfers.map((t) => (
                      <TransferRow
                        key={t.transferId.toString()}
                        transfer={t}
                        onClaim={handleClaimById}
                        disabled={isProcessing}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </Card>

      {/* Transaction link */}
      {lastTxHash && (
        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-emerald-400">Transaction Confirmed</p>
              <p className="font-mono text-xs text-zinc-500">
                {lastTxHash.slice(0, 18)}...{lastTxHash.slice(-12)}
              </p>
            </div>
            <a
              href={`https://sepolia.arbiscan.io/tx/${lastTxHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-sm text-zinc-400 hover:underline"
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

function TransferRow({
  transfer,
  onClaim,
  disabled,
}: {
  transfer: IncomingTransfer;
  onClaim: (id: bigint) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-zinc-800/60 bg-zinc-900/60 px-4 py-3 transition-all hover:border-zinc-800">
      <span className="text-sm font-medium">#{transfer.transferId.toString()}</span>
      <span className="text-xs text-zinc-500">
        from {transfer.sender.slice(0, 6)}...{transfer.sender.slice(-4)}
      </span>
      <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs font-medium">
        {transfer.tokenSymbol}
      </span>
      <div className="flex-1" />
      {transfer.reverted ? (
        <span className="flex items-center gap-1 text-xs text-zinc-500">
          <Undo2 className="h-3.5 w-3.5" />
          Reverted
        </span>
      ) : transfer.claimed ? (
        <span className="flex items-center gap-1 text-xs text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Claimed
        </span>
      ) : (
        <button
          onClick={() => onClaim(transfer.transferId)}
          disabled={disabled}
          className="rounded-xl bg-white px-3 py-1.5 text-xs font-medium text-black transition-all hover:bg-zinc-200 disabled:opacity-50"
        >
          Claim
        </button>
      )}
    </div>
  );
}

function OutgoingTransferRow({
  transfer,
  onRevert,
  disabled,
}: {
  transfer: OutgoingTransfer;
  onRevert: (id: bigint) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-zinc-800/60 bg-zinc-900/60 px-4 py-3 transition-all hover:border-zinc-800">
      <span className="text-sm font-medium">#{transfer.transferId.toString()}</span>
      <span className="text-xs text-zinc-500">
        to {transfer.receiver.slice(0, 6)}...{transfer.receiver.slice(-4)}
      </span>
      <span className="rounded-full bg-white/5 px-2.5 py-0.5 text-xs font-medium">
        {transfer.tokenSymbol}
      </span>
      <div className="flex-1" />
      {transfer.reverted ? (
        <span className="flex items-center gap-1 text-xs text-zinc-500">
          <Undo2 className="h-3.5 w-3.5" />
          Reverted
        </span>
      ) : transfer.claimed ? (
        <span className="flex items-center gap-1 text-xs text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Claimed
        </span>
      ) : (
        <button
          onClick={() => onRevert(transfer.transferId)}
          disabled={disabled}
          className="rounded-xl border border-zinc-800 px-3 py-1.5 text-xs font-medium text-zinc-500 transition-all hover:border-red-900/30 hover:text-red-400 disabled:opacity-50"
        >
          Revert
        </button>
      )}
    </div>
  );
}

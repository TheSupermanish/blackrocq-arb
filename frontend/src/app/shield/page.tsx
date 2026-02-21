"use client";

import { useState } from "react";
import {
  useAccount,
  useWriteContract,
  usePublicClient,
  useReadContract,
} from "wagmi";
import { parseEther, formatEther, erc20Abi, type Address } from "viem";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { AmountInput } from "@/components/AmountInput";
import { StepIndicator } from "@/components/StepIndicator";
import { TabGroup } from "@/components/TabGroup";
import {
  getContracts,
  MockERC20ABI,
  ShadowVaultABI,
  type MockTokenInfo,
  type TokenInfo,
} from "@/config/contracts";
import { useEncryptedBalance } from "@/hooks/useEncryptedBalance";
import {
  Shield,
  ShieldOff,
  CheckCircle2,
  ExternalLink,
  AlertTriangle,
  Lock,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";

type TxStep = "idle" | "approving" | "shielding" | "unshielding" | "done";

function extractRevertReason(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("Token not registered"))
    return "This token pair is not registered in the vault.";
  if (msg.includes("insufficient allowance"))
    return "Approval failed. Please try again.";
  if (msg.includes("reverted"))
    return "Transaction would fail. Check your balance and try again.";
  return msg;
}

const TABS = [
  { key: "shield", label: "Shield", icon: <Shield className="h-4 w-4" /> },
  { key: "unshield", label: "Unshield", icon: <ShieldOff className="h-4 w-4" /> },
];

function ShieldTab() {
  const { chain, address } = useAccount();
  const { mockTokens, tokens, shadowVault } = getContracts(chain?.id ?? 421614);
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();

  const [selectedMock, setSelectedMock] = useState<MockTokenInfo | null>(null);
  const [amount, setAmount] = useState("");
  const [txStep, setTxStep] = useState<TxStep>("idle");
  const [lastTxHash, setLastTxHash] = useState<`0x${string}` | null>(null);

  const { data: mockBalance } = useReadContract({
    address: selectedMock?.address,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!selectedMock && !!address },
  });

  const encToken = selectedMock
    ? tokens.find((t) => t.symbol === selectedMock.encryptedCounterpart)
    : null;

  const handleShield = async () => {
    if (!selectedMock || !amount || !address || !publicClient || !encToken) return;

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      toast.error("Enter a valid amount");
      return;
    }

    try {
      const amountWei = parseEther(amount);

      setTxStep("approving");
      await publicClient.simulateContract({
        address: selectedMock.address,
        abi: erc20Abi,
        functionName: "approve",
        args: [shadowVault, amountWei],
        account: address,
      });

      await writeContractAsync({
        address: selectedMock.address,
        abi: erc20Abi,
        functionName: "approve",
        args: [shadowVault, amountWei],
      });

      setTxStep("shielding");
      await publicClient.simulateContract({
        address: shadowVault,
        abi: ShadowVaultABI,
        functionName: "deposit",
        args: [encToken.address, amountWei],
        account: address,
      });

      const hash = await writeContractAsync({
        address: shadowVault,
        abi: ShadowVaultABI,
        functionName: "deposit",
        args: [encToken.address, amountWei],
      });

      setLastTxHash(hash);
      setTxStep("done");
      toast.success(
        `Shielded ${amount} ${selectedMock.symbol} into ${encToken.symbol}!`
      );
      setAmount("");
    } catch (err) {
      console.error("Shield failed:", err);
      toast.error(extractRevertReason(err));
      setTxStep("idle");
    }
  };

  const isProcessing = txStep !== "idle" && txStep !== "done";

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-2 block text-xs font-medium text-muted">
          Token to shield
        </label>
        <select
          value={selectedMock?.symbol ?? ""}
          onChange={(e) => {
            const token = mockTokens.find((t) => t.symbol === e.target.value);
            if (token) {
              setSelectedMock(token);
              setTxStep("idle");
              setLastTxHash(null);
            }
          }}
          className="w-full rounded-2xl border border-white/10 bg-surface-card/60 px-4 py-3 text-sm text-foreground outline-none transition-all hover:border-white/15 focus:border-accent-cyan/20"
        >
          <option value="" disabled>
            Select token
          </option>
          {mockTokens.map((token) => (
            <option key={token.symbol} value={token.symbol}>
              {token.symbol} - {token.name}
            </option>
          ))}
        </select>
      </div>

      <AmountInput
        value={amount}
        onChange={(v) => {
          setAmount(v);
          setTxStep("idle");
        }}
        placeholder="0.0"
        label="Amount"
      />

      {selectedMock && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            Balance:{" "}
            {mockBalance !== undefined
              ? parseFloat(formatEther(mockBalance as bigint)).toLocaleString(
                  undefined,
                  { maximumFractionDigits: 4 }
                )
              : "..."}
          </span>
          {encToken && (
            <span className="flex items-center gap-1">
              <ArrowRight className="h-3 w-3" />
              Receives: {encToken.symbol}
            </span>
          )}
        </div>
      )}

      {txStep !== "idle" && (
        <div className="space-y-2">
          <StepIndicator
            label={`Approving ${selectedMock?.symbol ?? ""} for vault`}
            status={txStep === "approving" ? "active" : "done"}
          />
          <StepIndicator
            label="Shielding into encrypted token"
            status={
              txStep === "shielding"
                ? "active"
                : txStep === "approving"
                  ? "pending"
                  : "done"
            }
          />
        </div>
      )}

      <Button
        className="w-full"
        size="lg"
        onClick={handleShield}
        disabled={!selectedMock || !amount || isProcessing}
      >
        {isProcessing ? (
          <span className="flex items-center gap-2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            {txStep === "approving" && "Approving..."}
            {txStep === "shielding" && "Shielding..."}
          </span>
        ) : (
          <span className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Approve + Shield
          </span>
        )}
      </Button>

      {txStep === "done" && encToken && (
        <div className="flex items-start gap-2 rounded-2xl border border-success/20 bg-success/5 p-3 text-sm text-success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            You now have encrypted {encToken.symbol}. Go swap privately!
          </span>
        </div>
      )}

      {lastTxHash && (
        <a
          href={`https://sepolia.arbiscan.io/tx/${lastTxHash}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-primary hover:underline"
        >
          Tx: {lastTxHash.slice(0, 14)}...
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}

function UnshieldTab() {
  const { chain, address } = useAccount();
  const { tokens, mockTokens, shadowVault } = getContracts(chain?.id ?? 421614);
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();

  const [selectedToken, setSelectedToken] = useState<TokenInfo | null>(null);
  const [amount, setAmount] = useState("");
  const [txStep, setTxStep] = useState<TxStep>("idle");
  const [lastTxHash, setLastTxHash] = useState<`0x${string}` | null>(null);

  const { balance: encBalance, isUnsealing } = useEncryptedBalance(
    selectedToken?.address
  );

  const mockToken = selectedToken
    ? mockTokens.find((m) => m.encryptedCounterpart === selectedToken.symbol)
    : null;

  const handleUnshield = async () => {
    if (!selectedToken || !amount || !address || !publicClient) return;

    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      toast.error("Enter a valid amount");
      return;
    }

    try {
      const amountWei = parseEther(amount);

      setTxStep("unshielding");
      await publicClient.simulateContract({
        address: shadowVault,
        abi: ShadowVaultABI,
        functionName: "withdraw",
        args: [selectedToken.address, amountWei],
        account: address,
      });

      const hash = await writeContractAsync({
        address: shadowVault,
        abi: ShadowVaultABI,
        functionName: "withdraw",
        args: [selectedToken.address, amountWei],
      });

      setLastTxHash(hash);
      setTxStep("done");
      toast.success(
        `Unshielded! Received ${amount} ${mockToken?.symbol ?? "tokens"}`
      );
      setAmount("");
    } catch (err) {
      console.error("Unshield failed:", err);
      toast.error(extractRevertReason(err));
      setTxStep("idle");
    }
  };

  const isProcessing = txStep !== "idle" && txStep !== "done";

  return (
    <div className="space-y-4">
      <div>
        <label className="mb-2 block text-xs font-medium text-muted">
          Encrypted token to unshield
        </label>
        <select
          value={selectedToken?.symbol ?? ""}
          onChange={(e) => {
            const token = tokens.find((t) => t.symbol === e.target.value);
            if (token) {
              setSelectedToken(token);
              setTxStep("idle");
              setLastTxHash(null);
            }
          }}
          className="w-full rounded-2xl border border-white/10 bg-surface-card/60 px-4 py-3 text-sm text-foreground outline-none transition-all hover:border-white/15 focus:border-accent-cyan/20"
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

      <AmountInput
        value={amount}
        onChange={(v) => {
          setAmount(v);
          setTxStep("idle");
        }}
        placeholder="0.0"
        label="Amount to unshield"
      />

      {selectedToken && (
        <div className="flex items-center justify-between text-xs text-muted">
          <span className="flex items-center gap-1">
            {isUnsealing ? (
              <>
                <Lock className="h-3 w-3 animate-pulse" />
                Decrypting balance...
              </>
            ) : encBalance !== null ? (
              <>
                Balance:{" "}
                {parseFloat(formatEther(encBalance)).toLocaleString(undefined, {
                  maximumFractionDigits: 4,
                })}
              </>
            ) : (
              <>
                <Lock className="h-3 w-3" />
                Balance: encrypted
              </>
            )}
          </span>
          {mockToken && (
            <span className="flex items-center gap-1">
              <ArrowRight className="h-3 w-3" />
              Receives: {mockToken.symbol}
            </span>
          )}
        </div>
      )}

      <div className="flex items-start gap-2 rounded-2xl border border-yellow-500/20 bg-yellow-500/5 p-3 text-sm text-yellow-400">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Unshielding reveals the amount on-chain.</span>
      </div>

      {txStep !== "idle" && (
        <div className="space-y-2">
          <StepIndicator
            label="Burning encrypted tokens"
            status={txStep === "unshielding" ? "active" : "done"}
          />
          <StepIndicator
            label="Withdrawing underlying tokens"
            status={txStep === "done" ? "done" : "pending"}
          />
        </div>
      )}

      <Button
        className="w-full"
        size="lg"
        onClick={handleUnshield}
        disabled={!selectedToken || !amount || isProcessing}
      >
        {isProcessing ? (
          <span className="flex items-center gap-2">
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            Unshielding...
          </span>
        ) : (
          <span className="flex items-center gap-2">
            <ShieldOff className="h-4 w-4" />
            Unshield
          </span>
        )}
      </Button>

      {txStep === "done" && mockToken && (
        <div className="flex items-start gap-2 rounded-2xl border border-success/20 bg-success/5 p-3 text-sm text-success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Received {mockToken.symbol} in your wallet.
          </span>
        </div>
      )}

      {lastTxHash && (
        <a
          href={`https://sepolia.arbiscan.io/tx/${lastTxHash}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-primary hover:underline"
        >
          Tx: {lastTxHash.slice(0, 14)}...
          <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
}

export default function ShieldPage() {
  const { isConnected } = useAccount();
  const [tab, setTab] = useState<"shield" | "unshield">("shield");

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-6">
        <h1 className="text-3xl font-bold">Connect to Shield</h1>
        <p className="text-muted">
          Connect your wallet to Arbitrum Sepolia to shield and unshield tokens.
        </p>
        <ConnectButton />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-6rem)] w-full flex-col items-center justify-center py-8">
      <div className="w-full max-w-[480px] space-y-4">
      <Card className="p-8">
        <TabGroup
          tabs={TABS}
          activeKey={tab}
          onChange={(key) => setTab(key as "shield" | "unshield")}
        />

        <p className="mt-5 mb-6 text-sm text-muted">
          {tab === "shield"
            ? "Deposit regular tokens to get encrypted private tokens."
            : "Burn encrypted tokens to withdraw regular tokens."}
        </p>

        {tab === "shield" ? <ShieldTab /> : <UnshieldTab />}
      </Card>
      </div>
    </div>
  );
}

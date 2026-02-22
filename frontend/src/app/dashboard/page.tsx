"use client";

import { useState } from "react";
import { useAccount, useWriteContract, usePublicClient, useReadContract } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { parseEther, formatEther, erc20Abi } from "viem";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { getContracts, MockERC20ABI } from "@/config/contracts";
import { useEncryptedBalance } from "@/hooks/useEncryptedBalance";
import { FheStatus } from "@/components/FheStatus";
import { useProtocolStats } from "@/hooks/useProtocolStats";
import { useUserActivity } from "@/hooks/useUserActivity";
import { useUnsealTransferAmount } from "@/hooks/useUnsealTransferAmount";
import { usePrivacyStore } from "@/stores/usePrivacyStore";
import type { ActivityItem, ActivityType } from "@/types/activity";
import {
  Eye,
  EyeOff,
  Lock,
  Coins,
  ExternalLink,
  Loader2,
  Wallet,
  Send,
  Download,
  ArrowLeftRight,
  Shield,
  ShieldOff,
  Plus,
  Minus,
  RefreshCw,
  Inbox,
  AlertTriangle,
  Undo2,
  TrendingUp,
  Globe,
} from "lucide-react";
import { toast } from "sonner";
import { extractRevertReason } from "@/lib/errors";
import type { Address } from "viem";
import { clsx } from "clsx";

// ============ Balance Cards ============

const ACCENT_COLORS: ("cyan" | "magenta" | "purple")[] = ["cyan", "magenta", "purple"];

function BalanceCard({
  symbol,
  name,
  tokenAddress,
  accent,
}: {
  symbol: string;
  name: string;
  tokenAddress: Address;
  accent?: "cyan" | "magenta" | "purple";
}) {
  const { balance, isLoading, isUnsealing, unsealError, retryUnseal } = useEncryptedBalance(tokenAddress);
  const { revealedItems, revealItem, hideItem } = usePrivacyStore();

  const itemId = `balance-${tokenAddress}`;
  const isRevealed = revealedItems.includes(itemId);

  return (
    <Card accent={accent}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">{name}</p>
          <p className="text-2xl font-bold">{symbol}</p>
        </div>
        <button
          onClick={() => isRevealed ? hideItem(itemId) : revealItem(itemId)}
          className="rounded-full p-2.5 text-muted transition-all hover:text-foreground hover:bg-white/5"
        >
          {isRevealed ? (
            <Eye className="h-5 w-5" />
          ) : (
            <EyeOff className="h-5 w-5" />
          )}
        </button>
      </div>
      <div className="mt-4">
        {isLoading ? (
          <div className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-muted" />
            <span className="text-sm text-muted">Loading...</span>
          </div>
        ) : isUnsealing ? (
          <div className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            <span className="text-sm text-primary">Decrypting with FHE...</span>
          </div>
        ) : !isRevealed ? (
          <div className="flex items-center gap-2 text-muted">
            <Lock className="h-4 w-4" />
            <span className="font-mono text-sm">Hidden</span>
          </div>
        ) : balance !== null ? (
          <p className="font-mono text-lg">
            {parseFloat(formatEther(balance)).toLocaleString(undefined, { maximumFractionDigits: 4 })}
          </p>
        ) : unsealError ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 text-muted">
              <Lock className="h-4 w-4" />
              <span className="font-mono text-sm">Encrypted on-chain</span>
            </div>
            <button
              onClick={() => {
                retryUnseal();
                toast.info("Recent swaps or transfers may take a moment to reflect.", { id: `decrypt-hint-${tokenAddress}` });
              }}
              className="flex items-center gap-1 text-xs text-primary hover:underline"
            >
              <RefreshCw className="h-3 w-3" />
              Retry decrypt
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-muted">
            <Lock className="h-4 w-4" />
            <span className="font-mono text-sm">Encrypted on-chain</span>
          </div>
        )}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <a
          href={`https://sepolia.arbiscan.io/address/${tokenAddress}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-primary hover:underline"
        >
          Contract
          <ExternalLink className="h-3 w-3" />
        </a>
        <button
          onClick={async () => {
            try {
              await window.ethereum?.request({
                method: "wallet_watchAsset",
                params: {
                  type: "ERC20",
                  options: {
                    address: tokenAddress,
                    symbol: symbol,
                    decimals: 18,
                  },
                },
              });
            } catch {
              // user rejected or no provider
            }
          }}
          className="flex items-center gap-1 text-xs text-muted hover:text-foreground"
        >
          <Wallet className="h-3 w-3" />
          Add to wallet
        </button>
      </div>
    </Card>
  );
}

function MockBalanceDisplay({ tokenAddress, symbol }: { tokenAddress: Address; symbol: string }) {
  const { address } = useAccount();
  const { data: balance } = useReadContract({
    address: tokenAddress,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  if (balance === undefined) return null;

  return (
    <span className="text-xs text-muted">
      {symbol}: {parseFloat(formatEther(balance as bigint)).toLocaleString(undefined, { maximumFractionDigits: 4 })}
    </span>
  );
}

// ============ Protocol Stats ============

function ProtocolStatsGrid() {
  const { stats, isLoading } = useProtocolStats();

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 py-4">
        <Loader2 className="h-4 w-4 animate-spin text-muted" />
        <span className="text-sm text-muted">Loading stats...</span>
      </div>
    );
  }

  if (!stats) return null;

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div className="rounded-2xl border border-accent-cyan/10 bg-surface-card/60 p-3">
        <p className="text-xs text-muted">Total Transfers</p>
        <p className="text-xl font-bold">{stats.totalTransfers}</p>
      </div>
      <div className="rounded-2xl border border-accent-magenta/10 bg-surface-card/60 p-3">
        <p className="text-xs text-muted">Total Swaps</p>
        <p className="text-xl font-bold">{stats.totalSwaps}</p>
      </div>
      <div className="rounded-2xl border border-accent-purple/10 bg-surface-card/60 p-3">
        <p className="text-xs text-muted">Total Shielded</p>
        <p className="font-mono text-lg font-bold">
          {parseFloat(formatEther(stats.totalShielded)).toLocaleString(undefined, { maximumFractionDigits: 2 })}
        </p>
      </div>
      <div className="rounded-2xl border border-accent-blue/10 bg-surface-card/60 p-3">
        <p className="text-xs text-muted">Liquidity Ops</p>
        <p className="text-xl font-bold">{stats.totalLiquidityOps}</p>
      </div>
    </div>
  );
}

// ============ Activity Feed ============

type FilterTab = "all" | "transfers" | "swaps" | "shield" | "liquidity" | "earn" | "xchain";

const FILTER_TABS: { key: FilterTab; label: string }[] = [
  { key: "all", label: "All" },
  { key: "transfers", label: "Transfers" },
  { key: "swaps", label: "Swaps" },
  { key: "shield", label: "Shield" },
  { key: "liquidity", label: "Liquidity" },
  { key: "earn", label: "Earn" },
  { key: "xchain", label: "XChain" },
];

const TYPE_TO_FILTER: Record<ActivityType, FilterTab> = {
  transfer_sent: "transfers",
  transfer_received: "transfers",
  transfer_claimed: "transfers",
  transfer_reverted: "transfers",
  swap: "swaps",
  liquidity_added: "liquidity",
  liquidity_removed: "liquidity",
  shielded: "shield",
  unshielded: "shield",
  yield_deposited: "earn",
  yield_withdrawn: "earn",
  yield_claimed: "earn",
  proof_relayed: "xchain",
  transfer_notified: "xchain",
};

function getActivityIcon(type: ActivityType) {
  switch (type) {
    case "transfer_sent":
      return <Send className="h-4 w-4" />;
    case "transfer_received":
      return <Download className="h-4 w-4" />;
    case "transfer_claimed":
      return <Download className="h-4 w-4 text-emerald-400" />;
    case "transfer_reverted":
      return <Undo2 className="h-4 w-4" />;
    case "swap":
      return <ArrowLeftRight className="h-4 w-4" />;
    case "liquidity_added":
      return <Plus className="h-4 w-4" />;
    case "liquidity_removed":
      return <Minus className="h-4 w-4" />;
    case "shielded":
      return <Shield className="h-4 w-4 text-slate-400" />;
    case "unshielded":
      return <ShieldOff className="h-4 w-4" />;
    case "yield_deposited":
    case "yield_withdrawn":
    case "yield_claimed":
      return <TrendingUp className="h-4 w-4" />;
    case "proof_relayed":
    case "transfer_notified":
      return <Globe className="h-4 w-4" />;
  }
}

function getActivityDescription(item: ActivityItem): string {
  switch (item.type) {
    case "transfer_sent":
      return item.counterparty
        ? `Sent transfer to ${item.counterparty.slice(0, 6)}...${item.counterparty.slice(-4)}`
        : "Sent transfer";
    case "transfer_received":
      return item.counterparty
        ? `Received transfer from ${item.counterparty.slice(0, 6)}...${item.counterparty.slice(-4)}`
        : "Received transfer";
    case "transfer_claimed":
      return `Claimed transfer #${item.transferId?.toString() ?? "?"}`;
    case "transfer_reverted":
      return `Reverted transfer #${item.transferId?.toString() ?? "?"}`;
    case "swap":
      return `Swapped ${item.tokenSymbol ?? "tokens"}`;
    case "liquidity_added":
      return "Added liquidity";
    case "liquidity_removed":
      return "Removed liquidity";
    case "shielded":
      return `Shielded ${item.tokenSymbol ?? "tokens"}`;
    case "unshielded":
      return `Unshielded ${item.tokenSymbol ?? "tokens"}`;
    case "yield_deposited":
      return `Deposited ${item.tokenSymbol ?? "tokens"} into yield vault`;
    case "yield_withdrawn":
      return `Withdrawn ${item.tokenSymbol ?? "tokens"} from yield vault`;
    case "yield_claimed":
      return `Claimed yield for ${item.tokenSymbol ?? "tokens"}`;
    case "proof_relayed":
      return `Relayed compliance proof cross-chain`;
    case "transfer_notified":
      return `Cross-chain transfer notified`;
  }
}

function formatAmount(amount: bigint): string {
  return parseFloat(formatEther(amount)).toLocaleString(undefined, {
    maximumFractionDigits: 4,
  });
}

function TransferAmountCell({ item }: { item: ActivityItem }) {
  const { globalHidden, revealedItems, revealItem, hideItem } = usePrivacyStore();
  const isRevealed = revealedItems.includes(item.id);
  const { amount, isUnsealing, unseal } = useUnsealTransferAmount(item.transferId);

  const isVisible = amount !== null && (isRevealed || !globalHidden);

  const handleToggle = async () => {
    if (isRevealed) {
      hideItem(item.id);
      return;
    }
    if (amount === null) await unseal();
    revealItem(item.id);
  };

  return (
    <>
      {isUnsealing ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" />
      ) : isVisible ? (
        <span className="text-sm font-mono">{formatAmount(amount)}</span>
      ) : amount !== null ? (
        <span className="text-sm font-mono text-slate-500">***</span>
      ) : (
        <span className="flex items-center gap-1 text-xs text-slate-500">
          <Lock className="h-3 w-3" />
          Encrypted
        </span>
      )}
      <button
        onClick={handleToggle}
        disabled={isUnsealing}
        className="rounded-full p-1.5 text-slate-500 transition-all hover:text-slate-300 hover:bg-white/5 disabled:opacity-50"
        title={isRevealed ? "Hide amount" : "Reveal amount"}
      >
        {isRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </button>
    </>
  );
}

function KnownAmountCell({ item }: { item: ActivityItem }) {
  const { globalHidden, revealedItems, revealItem, hideItem } = usePrivacyStore();
  const isRevealed = revealedItems.includes(item.id);
  const amount = item.amount!;

  const isVisible = isRevealed || !globalHidden;

  return (
    <>
      {isVisible ? (
        <span className="text-sm font-mono">{formatAmount(amount)}</span>
      ) : (
        <span className="text-sm font-mono text-slate-500">***</span>
      )}
      <button
        onClick={() => isRevealed ? hideItem(item.id) : revealItem(item.id)}
        className="rounded-full p-1.5 text-slate-500 transition-all hover:text-slate-300 hover:bg-white/5"
        title={isRevealed ? "Hide amount" : "Reveal amount"}
      >
        {isRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
      </button>
    </>
  );
}

function ActivityRow({ item }: { item: ActivityItem }) {
  const isTransfer = item.type === "transfer_sent" || item.type === "transfer_received";
  const hasKnownAmount = item.amount !== undefined;

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/5 bg-surface-card/60 px-4 py-3.5 transition-all hover:border-white/10">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/5">
        {getActivityIcon(item.type)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {getActivityDescription(item)}
        </p>
        {item.transferId !== undefined && item.type !== "transfer_claimed" && item.type !== "transfer_reverted" && (
          <p className="text-xs text-slate-500">
            Transfer #{item.transferId.toString()}
          </p>
        )}
      </div>
      {item.tokenSymbol && (
        <span className="shrink-0 rounded-full bg-white/5 px-2.5 py-0.5 text-xs font-medium">
          {item.tokenSymbol}
        </span>
      )}
      <div className="flex shrink-0 items-center gap-2">
        {isTransfer ? (
          <TransferAmountCell item={item} />
        ) : hasKnownAmount ? (
          <KnownAmountCell item={item} />
        ) : (
          <span className="flex items-center gap-1 text-xs text-slate-500">
            <Lock className="h-3 w-3" />
            Encrypted
          </span>
        )}
      </div>
      <a
        href={`https://sepolia.arbiscan.io/tx/${item.txHash}`}
        target="_blank"
        rel="noopener noreferrer"
        className="shrink-0 text-slate-400 transition-colors hover:text-slate-300"
      >
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </div>
  );
}

function ActivityFeed() {
  const { activities, isLoading, error, refetch } = useUserActivity();
  const [activeTab, setActiveTab] = useState<FilterTab>("all");

  const filtered =
    activeTab === "all"
      ? activities
      : activities.filter((a) => TYPE_TO_FILTER[a.type] === activeTab);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Your Activity</h2>
        <button
          onClick={() => refetch()}
          disabled={isLoading}
          className="rounded-full p-2 text-slate-500 transition-all hover:text-slate-300 hover:bg-white/5"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
        </button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={clsx(
              "shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-all",
              activeTab === tab.key
                ? "bg-white/10 text-white"
                : "text-slate-500 hover:text-slate-300 hover:bg-white/5"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-2xl border border-red-900/30 bg-red-950/20 p-4 text-sm text-red-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Failed to load activity. Try refreshing.</span>
        </div>
      ) : isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-white/5" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/5 py-12 text-slate-500">
          <Inbox className="h-8 w-8" />
          <p className="text-sm">
            {activeTab === "all" ? "No activity yet" : `No ${activeTab} activity yet`}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((item) => (
            <ActivityRow key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

// ============ Main Page ============

export default function DashboardPage() {
  const { isConnected, chain, address } = useAccount();
  const { tokens, mockTokens } = getContracts(chain?.id ?? 421614);
  const { writeContractAsync } = useWriteContract();
  const publicClient = usePublicClient();
  const [isMinting, setIsMinting] = useState(false);
  const [lastMintTx, setLastMintTx] = useState<string | null>(null);

  const handleMockMint = async (tokenAddress: Address, symbol: string, amount: string) => {
    if (!address || !publicClient) return;
    setIsMinting(true);
    try {
      const amountWei = parseEther(amount);

      await publicClient.simulateContract({
        address: tokenAddress,
        abi: MockERC20ABI,
        functionName: "mint",
        args: [address, amountWei],
        account: address,
      });

      const hash = await writeContractAsync({
        address: tokenAddress,
        abi: MockERC20ABI,
        functionName: "mint",
        args: [address, amountWei],
      });

      setLastMintTx(hash);
      toast.success(`Minted ${amount} ${symbol}! Tx: ${hash.slice(0, 10)}...`);
    } catch (err) {
      console.error("Mint failed:", err);
      toast.error(extractRevertReason(err));
    } finally {
      setIsMinting(false);
    }
  };

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-6">
        <h1 className="text-3xl font-bold">Connect Your Wallet</h1>
        <p className="text-muted">
          Connect to Arbitrum Sepolia to view your dashboard.
        </p>
        <ConnectButton />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 pt-4">
      <FheStatus />

      {/* Balance Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tokens.map((token, i) => (
          <BalanceCard
            key={token.symbol}
            symbol={token.symbol}
            name={token.name}
            tokenAddress={token.address}
            accent={ACCENT_COLORS[i % ACCENT_COLORS.length]}
          />
        ))}
      </div>

      {/* Protocol Stats */}
      <Card>
        <h2 className="mb-4 text-lg font-semibold">Protocol Activity</h2>
        <ProtocolStatsGrid />
      </Card>

      {/* Mock Token Faucet */}
      <Card>
        <h2 className="mb-3 text-lg font-semibold">Mock Token Faucet</h2>
        <p className="mb-4 text-sm text-muted">
          Get test tokens to shield. Anyone can mint -- no restrictions.
        </p>
        <div className="flex flex-wrap gap-2">
          {mockTokens.map((token) => (
            <Button
              key={token.symbol}
              variant="secondary"
              size="sm"
              disabled={isMinting}
              onClick={() =>
                handleMockMint(
                  token.address,
                  token.symbol,
                  token.symbol === "mWETH" ? "5" : token.symbol === "mUSDC" ? "10000" : "0.5"
                )
              }
            >
              <Coins className="mr-1.5 h-3.5 w-3.5" />
              Mint {token.symbol === "mWETH" ? "5" : token.symbol === "mUSDC" ? "10k" : "0.5"}{" "}
              {token.symbol}
            </Button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          {mockTokens.map((token) => (
            <MockBalanceDisplay
              key={token.symbol}
              tokenAddress={token.address}
              symbol={token.symbol}
            />
          ))}
        </div>
        {lastMintTx && (
          <a
            href={`https://sepolia.arbiscan.io/tx/${lastMintTx}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-center gap-1 text-xs text-primary hover:underline"
          >
            Last mint tx: {lastMintTx.slice(0, 14)}...
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </Card>

      {/* Activity Feed */}
      <ActivityFeed />
    </div>
  );
}

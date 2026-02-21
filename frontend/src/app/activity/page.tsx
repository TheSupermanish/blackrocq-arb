"use client";

import { useState } from "react";
import { useAccount } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { formatEther } from "viem";
import { Card } from "@/components/Card";
import { useUserActivity } from "@/hooks/useUserActivity";
import { useUnsealTransferAmount } from "@/hooks/useUnsealTransferAmount";
import { usePrivacyStore } from "@/stores/usePrivacyStore";
import type { ActivityItem, ActivityType } from "@/types/activity";
import {
  Send,
  Download,
  ArrowLeftRight,
  Shield,
  ShieldOff,
  Plus,
  Minus,
  Lock,
  Eye,
  EyeOff,
  ExternalLink,
  RefreshCw,
  Inbox,
  AlertTriangle,
  Undo2,
  Loader2,
  TrendingUp,
  Globe,
} from "lucide-react";
import { clsx } from "clsx";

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
      return <Download className="h-4 w-4 text-success" />;
    case "transfer_reverted":
      return <Undo2 className="h-4 w-4" />;
    case "swap":
      return <ArrowLeftRight className="h-4 w-4" />;
    case "liquidity_added":
      return <Plus className="h-4 w-4" />;
    case "liquidity_removed":
      return <Minus className="h-4 w-4" />;
    case "shielded":
      return <Shield className="h-4 w-4 text-primary" />;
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

function getIconBg(type: ActivityType): string {
  switch (type) {
    case "transfer_sent":
    case "transfer_received":
    case "transfer_claimed":
    case "transfer_reverted":
      return "bg-accent-cyan/10";
    case "swap":
      return "bg-primary/10";
    case "liquidity_added":
    case "liquidity_removed":
      return "bg-accent-blue/10";
    case "shielded":
    case "unshielded":
      return "bg-accent-purple/10";
    case "yield_deposited":
    case "yield_withdrawn":
    case "yield_claimed":
      return "bg-emerald-500/10";
    case "proof_relayed":
    case "transfer_notified":
      return "bg-sky-500/10";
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

export default function ActivityPage() {
  const { isConnected } = useAccount();
  const { activities, isLoading, error, refetch } = useUserActivity();
  const [activeTab, setActiveTab] = useState<FilterTab>("all");

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-6">
        <h1 className="text-3xl font-bold">Connect to View Activity</h1>
        <p className="text-muted">
          Connect your wallet to see your transaction history.
        </p>
        <ConnectButton />
      </div>
    );
  }

  const filtered =
    activeTab === "all"
      ? activities
      : activities.filter((a) => TYPE_TO_FILTER[a.type] === activeTab);

  const transferCount = activities.filter(
    (a) => a.type === "transfer_sent" || a.type === "transfer_received"
  ).length;
  const swapCount = activities.filter((a) => a.type === "swap").length;
  const shieldCount = activities.filter(
    (a) => a.type === "shielded" || a.type === "unshielded"
  ).length;
  const lpCount = activities.filter(
    (a) => a.type === "liquidity_added" || a.type === "liquidity_removed"
  ).length;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6 pt-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            <span className="text-gradient">Activity</span>
          </h1>
          <p className="mt-1 text-muted">
            Your on-chain transaction history.
          </p>
        </div>
        <button
          onClick={() => refetch()}
          disabled={isLoading}
          className="rounded-full p-2.5 text-muted transition-all hover:text-foreground hover:bg-white/5"
        >
          <RefreshCw
            className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
          />
        </button>
      </div>

      {/* User Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card accent="cyan" className="!p-4">
          <p className="text-xs text-muted">Transfers</p>
          <p className="text-xl font-bold">{transferCount}</p>
        </Card>
        <Card accent="magenta" className="!p-4">
          <p className="text-xs text-muted">Swaps</p>
          <p className="text-xl font-bold">{swapCount}</p>
        </Card>
        <Card accent="purple" className="!p-4">
          <p className="text-xs text-muted">Shield/Unshield</p>
          <p className="text-xl font-bold">{shieldCount}</p>
        </Card>
        <Card className="!p-4">
          <p className="text-xs text-muted">LP Ops</p>
          <p className="text-xl font-bold">{lpCount}</p>
        </Card>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1.5">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={clsx(
              "rounded-full px-4 py-2 text-sm font-medium transition-all",
              activeTab === tab.key
                ? "bg-white/10 text-white"
                : "text-muted hover:text-foreground hover:bg-white/5"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Activity Feed */}
      {error ? (
        <div className="flex items-start gap-2 rounded-2xl border border-error/20 bg-error/5 p-4 text-sm text-error">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Failed to load activity. Try refreshing.</span>
        </div>
      ) : isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-2xl bg-surface-card/40"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/5 py-12 text-muted">
          <Inbox className="h-8 w-8" />
          <p className="text-sm">
            {activeTab === "all"
              ? "No activity yet"
              : `No ${activeTab} activity yet`}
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
        <Loader2 className="h-3.5 w-3.5 animate-spin text-muted" />
      ) : isVisible ? (
        <span className="text-sm font-mono">{formatAmount(amount)}</span>
      ) : amount !== null ? (
        <span className="text-sm font-mono text-muted">***</span>
      ) : (
        <span className="flex items-center gap-1 text-xs text-muted">
          <Lock className="h-3 w-3" />
          Encrypted
        </span>
      )}
      <button
        onClick={handleToggle}
        disabled={isUnsealing}
        className="rounded-full p-1.5 text-muted transition-all hover:text-foreground hover:bg-white/5 disabled:opacity-50"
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
        <span className="text-sm font-mono text-muted">***</span>
      )}
      <button
        onClick={() => isRevealed ? hideItem(item.id) : revealItem(item.id)}
        className="rounded-full p-1.5 text-muted transition-all hover:text-foreground hover:bg-white/5"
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
    <div className="flex items-center gap-3 rounded-2xl border border-white/5 bg-surface-dark/60 px-4 py-3.5 backdrop-blur transition-all hover:border-white/10">
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${getIconBg(item.type)}`}>
        {getActivityIcon(item.type)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {getActivityDescription(item)}
        </p>
        {item.transferId !== undefined && item.type !== "transfer_claimed" && item.type !== "transfer_reverted" && (
          <p className="text-xs text-muted">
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
          <span className="flex items-center gap-1 text-xs text-muted">
            <Lock className="h-3 w-3" />
            Encrypted
          </span>
        )}
      </div>
      <a
        href={`https://sepolia.arbiscan.io/tx/${item.txHash}`}
        target="_blank"
        rel="noopener noreferrer"
        className="shrink-0 text-primary transition-colors hover:text-foreground"
      >
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </div>
  );
}

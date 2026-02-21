"use client";

import { useAccount, useWriteContract, usePublicClient, useReadContract } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { parseEther, formatEther, erc20Abi } from "viem";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { getContracts, MockERC20ABI } from "@/config/contracts";
import { useEncryptedBalance } from "@/hooks/useEncryptedBalance";
import { FheStatus } from "@/components/FheStatus";
import { Eye, EyeOff, Lock, Coins, ExternalLink, Loader2, Wallet, ArrowRight } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { usePrivacyStore } from "@/stores/usePrivacyStore";
import Link from "next/link";
import type { Address } from "viem";
import { useProtocolStats } from "@/hooks/useProtocolStats";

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
  const { balance, isLoading, isUnsealing, unsealError } = useEncryptedBalance(tokenAddress);
  const { globalHidden, revealedItems, revealItem, hideItem } = usePrivacyStore();

  const itemId = `balance-${tokenAddress}`;
  const isRevealed = revealedItems.includes(itemId);
  const showBalance = isRevealed || !globalHidden;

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
        {isLoading || isUnsealing ? (
          <div className="flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin text-muted" />
            <span className="text-sm text-muted">
              {isUnsealing ? "Decrypting..." : "Loading..."}
            </span>
          </div>
        ) : showBalance ? (
          <div>
            {unsealError ? (
              <div className="flex items-center gap-2 text-muted">
                <Lock className="h-4 w-4" />
                <span className="font-mono text-sm">Encrypted on-chain</span>
              </div>
            ) : balance !== null ? (
              <p className="font-mono text-lg">
                {parseFloat(formatEther(balance)).toLocaleString(undefined, { maximumFractionDigits: 4 })}
              </p>
            ) : (
              <p className="font-mono text-lg">0</p>
            )}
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

function ProtocolActivityCard() {
  const { stats, isLoading } = useProtocolStats();

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Protocol Activity</h2>
        <Link
          href="/activity"
          className="flex items-center gap-1 text-xs text-primary hover:underline"
        >
          View your activity
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
      {isLoading ? (
        <div className="flex items-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin text-muted" />
          <span className="text-sm text-muted">Loading stats...</span>
        </div>
      ) : stats ? (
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
      ) : (
        <p className="text-sm text-muted">No stats available</p>
      )}
    </Card>
  );
}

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
      const msg = err instanceof Error ? err.message : String(err);
      toast.error(msg.includes("reverted") ? "Transaction failed." : msg);
    } finally {
      setIsMinting(false);
    }
  };

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-6">
        <h1 className="text-3xl font-bold">Connect Your Wallet</h1>
        <p className="text-muted">
          Connect to Arbitrum Sepolia to view your encrypted balances.
        </p>
        <ConnectButton />
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            <span className="text-gradient">Dashboard</span>
          </h1>
          <p className="mt-1 text-muted">
            Your encrypted token balances on Arbitrum Sepolia.
          </p>
        </div>
      </div>

      <FheStatus />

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

      <ProtocolActivityCard />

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

      <Card>
        <h2 className="mb-4 text-lg font-semibold">How FHE Privacy Works</h2>
        <div className="space-y-2 text-sm text-muted">
          <p>
            All balances are stored encrypted on-chain using Fully Homomorphic
            Encryption (FHE) via the Fhenix CoFHE coprocessor.
          </p>
          <p>
            The smart contracts perform arithmetic directly on encrypted values.
            No data is ever decrypted on-chain.
          </p>
          <p>
            Only you can unseal your balances by creating an FHE permit and
            decrypting client-side with cofhejs.
          </p>
        </div>
      </Card>
    </div>
  );
}

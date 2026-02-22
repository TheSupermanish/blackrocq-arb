"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { formatEther } from "viem";
import { useAccount } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import {
  Shield,
  ShieldOff,
  ArrowLeftRight,
  Send,
  Droplets,
  Lock,
  ArrowUpRight,
  ArrowDown,
  Settings,
  Zap,
  Wallet,
  Code,
  Link as LinkIcon,
  Github,
  Twitter,
  TrendingUp,
  BadgeCheck,
} from "lucide-react";
import { useProtocolStats } from "@/hooks/useProtocolStats";

function ProtocolStatsSection() {
  const { stats, isLoading } = useProtocolStats();

  return (
    <section className="w-full border-y border-white/5 bg-black/30 backdrop-blur-md relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-r from-accent-blue/5 via-transparent to-accent-magenta/5" />
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="group rounded-3xl border border-accent-cyan/20 bg-surface-dark/40 p-8 shadow-subtle-cyan transition-all duration-300 hover:border-accent-cyan/40 hover:bg-surface-dark/60">
            <div className="mb-2 font-medium text-slate-400 transition-colors group-hover:text-accent-cyan">
              Total Transfers
            </div>
            <div className="text-5xl font-bold tracking-tight text-white drop-shadow-lg">
              {isLoading ? (
                <span className="text-3xl text-muted">...</span>
              ) : (
                <>
                  {stats?.totalTransfers ?? 0}
                  <span className="align-top text-4xl text-accent-cyan">+</span>
                </>
              )}
            </div>
          </div>
          <div className="group rounded-3xl border border-accent-magenta/20 bg-surface-dark/40 p-8 shadow-subtle-magenta transition-all duration-300 hover:border-accent-magenta/40 hover:bg-surface-dark/60">
            <div className="mb-2 font-medium text-slate-400 transition-colors group-hover:text-accent-magenta">
              Total Swaps
            </div>
            <div className="text-5xl font-bold tracking-tight text-white drop-shadow-lg">
              {isLoading ? (
                <span className="text-3xl text-muted">...</span>
              ) : (
                <>
                  {stats?.totalSwaps ?? 0}
                  <span className="align-top text-4xl text-accent-magenta">+</span>
                </>
              )}
            </div>
          </div>
          <div className="group rounded-3xl border border-indigo-500/20 bg-surface-dark/40 p-8 shadow-subtle-indigo transition-all duration-300 hover:border-indigo-500/40 hover:bg-surface-dark/60">
            <div className="mb-2 font-medium text-slate-400 transition-colors group-hover:text-indigo-400">
              Total Shielded
            </div>
            <div className="text-5xl font-bold tracking-tight text-white drop-shadow-lg">
              {isLoading ? (
                <span className="text-3xl text-muted">...</span>
              ) : (
                <>
                  {stats?.totalShielded
                    ? parseFloat(formatEther(stats.totalShielded)).toLocaleString(undefined, { maximumFractionDigits: 0 })
                    : "0"}
                  <span className="align-top text-4xl text-indigo-500">+</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { isConnected } = useAccount();
  const router = useRouter();

  return (
    <div className="flex flex-col items-center">
      {/* ========== HERO SECTION ========== */}
      <section className="flex min-h-screen w-full flex-col items-center pt-32 pb-20 relative">
        <div className="w-full max-w-[480px] flex flex-col gap-6">
          {/* Swap card */}
          <div className="relative rounded-[2rem] border border-white/10 bg-surface-dark/80 p-2 shadow-card backdrop-blur-2xl ring-1 ring-white/5">
            <div className="flex flex-col gap-1 p-4">
              {/* Header */}
              <div className="mb-3 flex items-center justify-between px-1">
                <div className="flex gap-4">
                  <Link href="/swap" className="cursor-pointer border-b-2 border-primary pb-1 font-semibold text-white transition-colors">
                    Secure Swap
                  </Link>
                  <Link href="/shield" className="cursor-pointer pb-1 font-medium text-slate-500 transition-colors hover:text-white">
                    Shield
                  </Link>
                </div>
                <button onClick={() => router.push("/swap")} className="rounded-full p-2 text-slate-500 transition-colors hover:bg-white/5 hover:text-white">
                  <Settings className="h-5 w-5" />
                </button>
              </div>

              {/* You pay */}
              <div
                onClick={() => router.push("/swap")}
                className="group cursor-pointer rounded-2xl border border-transparent bg-surface-card/60 p-4 transition-all hover:border-white/5 hover:bg-surface-input"
              >
                <div className="mb-3 flex justify-between">
                  <label className="text-sm font-medium text-slate-400">You pay</label>
                  <span className="rounded-md border border-accent-blue/20 bg-accent-blue/10 px-2 py-0.5 text-xs font-semibold text-accent-blue transition-colors group-hover:bg-accent-blue/20">
                    Max
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-4xl font-medium text-slate-600">0</span>
                  <div className="flex min-w-fit items-center gap-2 rounded-full border border-white/10 bg-black/40 py-1.5 pl-2 pr-3 transition-all group-hover:border-accent-blue/40 group-hover:bg-black/60">
                    <div className="flex h-6 w-6 items-center justify-center rounded-full bg-accent-blue/20 text-accent-blue">
                      <Shield className="h-3.5 w-3.5" />
                    </div>
                    <span className="text-lg font-semibold text-white">sETH</span>
                    <ArrowDown className="h-4 w-4 text-slate-400" />
                  </div>
                </div>
                <div className="mt-2 flex justify-between text-sm text-slate-500">
                  <span>$0.00</span>
                  <span>Balance: encrypted</span>
                </div>
              </div>

              {/* Arrow divider */}
              <div className="relative z-10 -my-2 flex justify-center">
                <div className="rounded-xl border border-white/5 bg-surface-dark p-1.5">
                  <button onClick={() => router.push("/swap")} className="rounded-xl border border-white/5 bg-surface-card p-2 text-slate-400 shadow-lg transition-all hover:scale-110 hover:text-primary active:scale-95">
                    <ArrowDown className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* You receive */}
              <div
                onClick={() => router.push("/swap")}
                className="group mt-1 cursor-pointer rounded-2xl border border-transparent bg-surface-card/60 p-4 transition-all hover:border-white/5 hover:bg-surface-input"
              >
                <div className="mb-3 flex justify-between">
                  <label className="text-sm font-medium text-slate-400">You receive</label>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-slate-600">
                    <Lock className="h-5 w-5" />
                    <span className="text-4xl font-medium">Encrypted</span>
                  </div>
                  <Link
                    href="/swap"
                    onClick={(e) => e.stopPropagation()}
                    className="flex min-w-fit items-center gap-2 rounded-full border border-transparent bg-btn-gradient py-1.5 pl-3 pr-2 text-white shadow-neon transition-all hover:opacity-90"
                  >
                    <span className="text-lg font-semibold">Select token</span>
                    <ArrowDown className="h-4 w-4 text-white/80" />
                  </Link>
                </div>
                <div className="mt-2 flex justify-between text-sm text-slate-500">
                  <span>$0.00</span>
                  <span>Balance: 0</span>
                </div>
              </div>

              {/* CTA */}
              <div className="mt-3">
                {isConnected ? (
                  <button
                    onClick={() => router.push("/swap")}
                    className="flex w-full items-center justify-center rounded-2xl border border-white/10 bg-btn-gradient py-4 text-lg font-bold text-white shadow-neon transition-all hover:scale-[1.01] active:scale-[0.99]"
                  >
                    Start Swapping
                  </button>
                ) : (
                  <ConnectButton.Custom>
                    {({ openConnectModal }) => (
                      <button
                        onClick={openConnectModal}
                        className="flex w-full items-center justify-center rounded-2xl border border-white/10 bg-btn-gradient py-4 text-lg font-bold text-white shadow-neon transition-all hover:scale-[1.01] active:scale-[0.99]"
                      >
                        Connect Wallet
                      </button>
                    )}
                  </ConnectButton.Custom>
                )}
              </div>
            </div>
          </div>

          {/* Trending tokens */}
          <div className="mt-8 w-full overflow-hidden">
            <div className="mb-3 flex justify-center text-xs font-semibold uppercase tracking-widest text-slate-500">
              Privacy tokens
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <div className="flex cursor-pointer items-center gap-2 rounded-lg border border-accent-blue/20 bg-surface-card/40 px-3 py-1.5 shadow-sm backdrop-blur-sm transition-all hover:border-accent-blue/40 hover:bg-surface-card/80 hover:shadow-neon-blue">
                <span className="font-bold text-accent-blue">sETH</span>
                <span className="font-medium text-accent-cyan">FHE</span>
              </div>
              <div className="flex cursor-pointer items-center gap-2 rounded-lg border border-primary/20 bg-surface-card/40 px-3 py-1.5 shadow-sm backdrop-blur-sm transition-all hover:border-primary/40 hover:bg-surface-card/80 hover:shadow-neon">
                <span className="font-bold text-primary">sUSDC</span>
                <span className="font-medium text-accent-cyan">FHE</span>
              </div>
              <div className="flex cursor-pointer items-center gap-2 rounded-lg border border-orange-500/20 bg-surface-card/40 px-3 py-1.5 shadow-sm backdrop-blur-sm transition-all hover:border-orange-500/40 hover:bg-surface-card/80">
                <span className="font-bold text-orange-500">sBTC</span>
                <span className="font-medium text-accent-cyan">FHE</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========== STATS SECTION ========== */}
      <ProtocolStatsSection />

      {/* ========== FEATURE CARDS (2-col, tall) ========== */}
      <section className="w-full py-24 relative overflow-hidden">
        <div className="pointer-events-none absolute left-0 top-1/2 h-[40%] w-[40%] -translate-y-1/2 rounded-full bg-accent-blue/5 blur-[120px]" />
        <div className="pointer-events-none absolute right-0 top-1/2 h-[40%] w-[40%] -translate-y-1/2 rounded-full bg-accent-purple/5 blur-[120px]" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
          <h2 className="mb-16 text-center text-4xl font-bold md:text-5xl">
            <span className="bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
              Built for private DeFi
            </span>
          </h2>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {/* Privacy Shield Card */}
            <div className="group relative flex h-[500px] flex-col overflow-hidden rounded-[2.5rem] border border-accent-cyan/20 bg-gradient-to-br from-[#0c2f3a] via-[#0f1524] to-surface-dark shadow-lg transition-all duration-500 hover:border-accent-cyan/50 hover:shadow-glow">
              <div className="relative z-10 p-10">
                <div className="mb-6 inline-flex items-center justify-center rounded-xl bg-accent-cyan/10 p-3 text-accent-cyan ring-1 ring-accent-cyan/30 transition-all duration-300 group-hover:bg-accent-cyan group-hover:text-white">
                  <Shield className="h-8 w-8" />
                </div>
                <h3 className="mb-2 text-3xl font-bold text-white">Privacy Shield</h3>
                <p className="text-lg text-slate-400 transition-colors group-hover:text-slate-300">
                  Convert regular ERC-20 tokens into FHE-encrypted tokens. Your balances are hidden on-chain.
                </p>
              </div>
              <div className="relative z-10 mt-auto px-8 pb-0">
                <div className="translate-y-4 rounded-t-2xl border-t border-x border-accent-cyan/20 bg-surface-card/90 p-4 shadow-2xl backdrop-blur-md transition-all duration-500 group-hover:translate-y-0 group-hover:border-accent-cyan/40">
                  <div className="mb-4 flex items-center justify-between border-b border-white/5 pb-2">
                    <span className="text-sm text-slate-400">Token</span>
                    <span className="text-sm text-slate-400">Status</span>
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-accent-blue/20 text-xs text-accent-blue ring-1 ring-accent-blue/30">W</div>
                        <span className="font-medium">mWETH</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <ArrowLeftRight className="h-3 w-3 text-accent-cyan" />
                        <span className="font-medium text-accent-cyan">sETH</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/20 text-xs text-primary ring-1 ring-primary/30">U</div>
                        <span className="font-medium">mUSDC</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <ArrowLeftRight className="h-3 w-3 text-accent-cyan" />
                        <span className="font-medium text-accent-cyan">sUSDC</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between opacity-50">
                      <div className="flex items-center gap-2">
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-orange-500/20 text-xs text-orange-500 ring-1 ring-orange-500/30">B</div>
                        <span className="font-medium">mWBTC</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <ArrowLeftRight className="h-3 w-3 text-accent-cyan" />
                        <span className="font-medium text-accent-cyan">sBTC</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Secure Transfer Card */}
            <div className="group relative flex h-[500px] flex-col overflow-hidden rounded-[2.5rem] border border-accent-purple/20 bg-gradient-to-br from-[#3b154d] via-[#140e1f] to-surface-dark shadow-lg transition-all duration-500 hover:border-accent-purple/50 hover:shadow-[0_0_40px_rgba(168,85,247,0.15)]">
              <div className="relative z-10 p-10">
                <div className="mb-6 inline-flex items-center justify-center rounded-xl bg-accent-purple/10 p-3 text-accent-purple ring-1 ring-accent-purple/30 transition-all duration-300 group-hover:bg-accent-purple group-hover:text-white">
                  <Send className="h-8 w-8" />
                </div>
                <h3 className="mb-2 text-3xl font-bold text-white">Secure Transfer</h3>
                <p className="text-lg text-slate-400 transition-colors group-hover:text-slate-300">
                  Send tokens privately via encrypted escrow. Only sender and receiver can see the amount.
                </p>
              </div>
              <div className="relative z-10 mt-auto flex justify-center">
                <div className="w-64 translate-y-10 rounded-t-[2.5rem] border-t-4 border-x-4 border-surface-card bg-black/90 p-4 shadow-2xl backdrop-blur-md ring-1 ring-white/10 transition-transform duration-500 relative group-hover:translate-y-4">
                  <div className="absolute left-1/2 top-2 h-1 w-16 -translate-x-1/2 rounded-full bg-surface-card" />
                  <div className="mt-6 flex flex-col items-center justify-center">
                    <div className="mb-1 text-sm text-slate-400">Transfer #42</div>
                    <div className="mb-1 flex items-center gap-2">
                      <Lock className="h-4 w-4 text-accent-purple" />
                      <span className="text-2xl font-bold tracking-tight text-white">Encrypted</span>
                    </div>
                    <div className="mb-6 text-xs text-slate-500">
                      Only receiver can claim
                    </div>
                    <div className="flex w-full justify-center gap-4">
                      <div className="group/icon flex cursor-pointer flex-col items-center gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary shadow-neon transition-transform group-hover/icon:scale-110">
                          <Send className="h-4 w-4 text-white" />
                        </div>
                        <span className="text-xs text-slate-400 group-hover/icon:text-white">Send</span>
                      </div>
                      <div className="group/icon flex cursor-pointer flex-col items-center gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-surface-card transition-all group-hover/icon:border-white/30 group-hover/icon:bg-white/10">
                          <Wallet className="h-4 w-4" />
                        </div>
                        <span className="text-xs text-slate-400 group-hover/icon:text-white">Claim</span>
                      </div>
                      <div className="group/icon flex cursor-pointer flex-col items-center gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-surface-card transition-all group-hover/icon:border-white/30 group-hover/icon:bg-white/10">
                          <ArrowLeftRight className="h-4 w-4" />
                        </div>
                        <span className="text-xs text-slate-400 group-hover/icon:text-white">Swap</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ========== LINK CARDS (2x2 grid) ========== */}
      <section className="w-full border-y border-white/5 bg-surface-dark/80 py-20 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Link
              href="/swap"
              className="group relative overflow-hidden rounded-3xl border border-white/5 bg-background/40 p-8 transition-all duration-300 hover:border-primary/50 hover:bg-surface-card"
            >
              <div className="absolute -mr-8 -mt-8 right-0 top-0 h-32 w-32 rounded-bl-full bg-primary/5 transition-colors group-hover:bg-primary/10" />
              <div className="relative z-10 flex items-start justify-between">
                <div className="mb-4 rounded-xl bg-primary/10 p-3 text-primary transition-transform group-hover:scale-110">
                  <Zap className="h-7 w-7" />
                </div>
                <ArrowUpRight className="h-5 w-5 text-slate-600 transition-colors group-hover:text-primary" />
              </div>
              <h3 className="mb-2 text-xl font-bold text-white">Secure Swap</h3>
              <p className="text-slate-400 group-hover:text-slate-300">
                Encrypted token swaps with MEV protection and hidden amounts.
              </p>
            </Link>
            <Link
              href="/pool"
              className="group relative overflow-hidden rounded-3xl border border-white/5 bg-background/40 p-8 transition-all duration-300 hover:border-accent-blue/50 hover:bg-surface-card"
            >
              <div className="absolute -mr-8 -mt-8 right-0 top-0 h-32 w-32 rounded-bl-full bg-accent-blue/5 transition-colors group-hover:bg-accent-blue/10" />
              <div className="relative z-10 flex items-start justify-between">
                <div className="mb-4 rounded-xl bg-accent-blue/10 p-3 text-accent-blue transition-transform group-hover:scale-110">
                  <Droplets className="h-7 w-7" />
                </div>
                <ArrowUpRight className="h-5 w-5 text-slate-600 transition-colors group-hover:text-accent-blue" />
              </div>
              <h3 className="mb-2 text-xl font-bold text-white">Liquidity</h3>
              <p className="text-slate-400 group-hover:text-slate-300">
                Provide liquidity to encrypted AMM pools and earn trading fees.
              </p>
            </Link>
            <Link
              href="/shield"
              className="group relative overflow-hidden rounded-3xl border border-white/5 bg-background/40 p-8 transition-all duration-300 hover:border-accent-purple/50 hover:bg-surface-card"
            >
              <div className="absolute -mr-8 -mt-8 right-0 top-0 h-32 w-32 rounded-bl-full bg-accent-purple/5 transition-colors group-hover:bg-accent-purple/10" />
              <div className="relative z-10 flex items-start justify-between">
                <div className="mb-4 rounded-xl bg-accent-purple/10 p-3 text-accent-purple transition-transform group-hover:scale-110">
                  <ShieldOff className="h-7 w-7" />
                </div>
                <ArrowUpRight className="h-5 w-5 text-slate-600 transition-colors group-hover:text-accent-purple" />
              </div>
              <h3 className="mb-2 text-xl font-bold text-white">Shield / Unshield</h3>
              <p className="text-slate-400 group-hover:text-slate-300">
                Convert between regular and FHE-encrypted tokens in one click.
              </p>
            </Link>
            <Link
              href="/earn"
              className="group relative overflow-hidden rounded-3xl border border-white/5 bg-background/40 p-8 transition-all duration-300 hover:border-emerald-500/50 hover:bg-surface-card"
            >
              <div className="absolute -mr-8 -mt-8 right-0 top-0 h-32 w-32 rounded-bl-full bg-emerald-500/5 transition-colors group-hover:bg-emerald-500/10" />
              <div className="relative z-10 flex items-start justify-between">
                <div className="mb-4 rounded-xl bg-emerald-500/10 p-3 text-emerald-500 transition-transform group-hover:scale-110">
                  <TrendingUp className="h-7 w-7" />
                </div>
                <ArrowUpRight className="h-5 w-5 text-slate-600 transition-colors group-hover:text-emerald-500" />
              </div>
              <h3 className="mb-2 text-xl font-bold text-white">Private Yield</h3>
              <p className="text-slate-400 group-hover:text-slate-300">
                Earn yield on encrypted deposits. Nobody sees your position size or returns.
              </p>
            </Link>
            <Link
              href="/compliance"
              className="group relative overflow-hidden rounded-3xl border border-white/5 bg-background/40 p-8 transition-all duration-300 hover:border-amber-500/50 hover:bg-surface-card"
            >
              <div className="absolute -mr-8 -mt-8 right-0 top-0 h-32 w-32 rounded-bl-full bg-amber-500/5 transition-colors group-hover:bg-amber-500/10" />
              <div className="relative z-10 flex items-start justify-between">
                <div className="mb-4 rounded-xl bg-amber-500/10 p-3 text-amber-500 transition-transform group-hover:scale-110">
                  <BadgeCheck className="h-7 w-7" />
                </div>
                <ArrowUpRight className="h-5 w-5 text-slate-600 transition-colors group-hover:text-amber-500" />
              </div>
              <h3 className="mb-2 text-xl font-bold text-white">Compliance Proofs</h3>
              <p className="text-slate-400 group-hover:text-slate-300">
                Prove your balance exceeds a threshold without revealing it. Institutional privacy.
              </p>
            </Link>
            <Link
              href="/xchain"
              className="group relative overflow-hidden rounded-3xl border border-white/5 bg-background/40 p-8 transition-all duration-300 hover:border-sky-500/50 hover:bg-surface-card"
            >
              <div className="absolute -mr-8 -mt-8 right-0 top-0 h-32 w-32 rounded-bl-full bg-sky-500/5 transition-colors group-hover:bg-sky-500/10" />
              <div className="relative z-10 flex items-start justify-between">
                <div className="mb-4 rounded-xl bg-sky-500/10 p-3 text-sky-500 transition-transform group-hover:scale-110">
                  <LinkIcon className="h-7 w-7" />
                </div>
                <ArrowUpRight className="h-5 w-5 text-slate-600 transition-colors group-hover:text-sky-500" />
              </div>
              <h3 className="mb-2 text-xl font-bold text-white">XChain</h3>
              <p className="text-slate-400 group-hover:text-slate-300">
                Relay FHE compliance proofs cross-chain via LayerZero V2 to any destination.
              </p>
            </Link>
            <Link
              href="/activity"
              className="group relative overflow-hidden rounded-3xl border border-white/5 bg-background/40 p-8 transition-all duration-300 hover:border-orange-500/50 hover:bg-surface-card"
            >
              <div className="absolute -mr-8 -mt-8 right-0 top-0 h-32 w-32 rounded-bl-full bg-orange-500/5 transition-colors group-hover:bg-orange-500/10" />
              <div className="relative z-10 flex items-start justify-between">
                <div className="mb-4 rounded-xl bg-orange-500/10 p-3 text-orange-500 transition-transform group-hover:scale-110">
                  <LinkIcon className="h-7 w-7" />
                </div>
                <ArrowUpRight className="h-5 w-5 text-slate-600 transition-colors group-hover:text-orange-500" />
              </div>
              <h3 className="mb-2 text-xl font-bold text-white">Activity</h3>
              <p className="text-slate-400 group-hover:text-slate-300">
                Track all your private transactions with unseal-on-demand amounts.
              </p>
            </Link>
          </div>
        </div>
      </section>

      {/* ========== EXPLORE / HOW IT WORKS ========== */}
      <section className="w-full relative z-10 bg-background pt-20 pb-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Pill links */}
          <div className="mb-16">
            <h3 className="mb-8 text-2xl font-bold">
              <span className="bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent">
                How FHE Privacy Works
              </span>
            </h3>
            <div className="flex flex-wrap gap-4">
              <Link
                href="/shield"
                className="rounded-full border border-white/10 bg-surface-card px-6 py-3 text-sm font-semibold transition-all hover:scale-105 hover:bg-white hover:text-black hover:shadow-lg"
              >
                Shield Tokens
              </Link>
              <Link
                href="/swap"
                className="rounded-full border border-white/10 bg-surface-card px-6 py-3 text-sm font-semibold transition-all hover:scale-105 hover:bg-white hover:text-black hover:shadow-lg"
              >
                Encrypted Swaps
              </Link>
              <Link
                href="/transfer"
                className="rounded-full border border-white/10 bg-surface-card px-6 py-3 text-sm font-semibold transition-all hover:scale-105 hover:bg-white hover:text-black hover:shadow-lg"
              >
                Secure Transfers
              </Link>
              <Link
                href="/pool"
                className="rounded-full border border-white/10 bg-surface-card px-6 py-3 text-sm font-semibold transition-all hover:scale-105 hover:bg-white hover:text-black hover:shadow-lg"
              >
                Encrypted Pools
              </Link>
              <Link
                href="/earn"
                className="rounded-full border border-white/10 bg-surface-card px-6 py-3 text-sm font-semibold transition-all hover:scale-105 hover:bg-white hover:text-black hover:shadow-lg"
              >
                Private Yield
              </Link>
              <Link
                href="/compliance"
                className="rounded-full border border-white/10 bg-surface-card px-6 py-3 text-sm font-semibold transition-all hover:scale-105 hover:bg-white hover:text-black hover:shadow-lg"
              >
                Compliance Proofs
              </Link>
              <Link
                href="/xchain"
                className="rounded-full border border-white/10 bg-surface-card px-6 py-3 text-sm font-semibold transition-all hover:scale-105 hover:bg-white hover:text-black hover:shadow-lg"
              >
                XChain Relay
              </Link>
              <Link
                href="/dashboard"
                className="rounded-full border border-white/10 bg-surface-card px-6 py-3 text-sm font-semibold transition-all hover:scale-105 hover:bg-white hover:text-black hover:shadow-lg"
              >
                Dashboard
              </Link>
            </div>
          </div>

          {/* Footer grid */}
          <div className="grid grid-cols-2 gap-8 border-t border-white/5 pt-12 md:grid-cols-4 lg:grid-cols-5">
            <div className="col-span-2">
              <Link href="/" className="group mb-6 flex items-center gap-2">
                <Image
                  src="/rocqLogo.png"
                  alt="Blackrocq"
                  width={32}
                  height={32}
                  className="rounded-lg transition-transform group-hover:rotate-6"
                />
                <span className="text-xl font-bold tracking-tight text-white">Blackrocq</span>
              </Link>
              <p className="mb-6 max-w-xs text-sm leading-relaxed text-slate-400">
                Privacy-focused DeFi on Arbitrum. Swap, transfer, and provide
                liquidity with fully homomorphic encryption via Fhenix CoFHE.
              </p>
              <div className="flex gap-4">
                <span className="text-slate-400 transition-colors hover:text-primary hover:scale-110 transform cursor-pointer">
                  <Twitter className="h-5 w-5" />
                </span>
                <span className="text-slate-400 transition-colors hover:text-accent-blue hover:scale-110 transform cursor-pointer">
                  <Github className="h-5 w-5" />
                </span>
                <span className="text-slate-400 transition-colors hover:text-accent-purple hover:scale-110 transform cursor-pointer">
                  <Code className="h-5 w-5" />
                </span>
              </div>
            </div>
            <div>
              <h4 className="mb-4 font-bold text-white">App</h4>
              <ul className="space-y-3 text-sm text-slate-400">
                <li><Link className="transition-colors hover:text-accent-cyan" href="/swap">Swap</Link></li>
                <li><Link className="transition-colors hover:text-accent-cyan" href="/shield">Shield</Link></li>
                <li><Link className="transition-colors hover:text-accent-cyan" href="/transfer">Transfer</Link></li>
                <li><Link className="transition-colors hover:text-accent-cyan" href="/pool">Pools</Link></li>
                <li><Link className="transition-colors hover:text-accent-cyan" href="/earn">Earn</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-4 font-bold text-white">Protocol</h4>
              <ul className="space-y-3 text-sm text-slate-400">
                <li><Link className="transition-colors hover:text-accent-magenta" href="/dashboard">Dashboard</Link></li>
                <li><Link className="transition-colors hover:text-accent-magenta" href="/activity">Activity</Link></li>
                <li><Link className="transition-colors hover:text-accent-magenta" href="/compliance">Compliance</Link></li>
                <li><Link className="transition-colors hover:text-accent-magenta" href="/xchain">XChain</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-4 font-bold text-white">Resources</h4>
              <ul className="space-y-3 text-sm text-slate-400">
                <li><span className="cursor-default text-slate-600">Documentation</span></li>
                <li><span className="cursor-default text-slate-600">Blog</span></li>
                <li><span className="cursor-default text-slate-600">Brand Assets</span></li>
                <li><span className="cursor-default text-slate-600">Terms of Service</span></li>
              </ul>
            </div>
          </div>

          <div className="mt-12 border-t border-white/5 pt-8 text-center text-xs text-slate-600">
            &copy; {new Date().getFullYear()} Blackrocq. Built on Arbitrum with Fhenix CoFHE.
          </div>
        </div>
      </section>
    </div>
  );
}

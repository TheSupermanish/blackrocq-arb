"use client";

import { createContext, useContext, useState, useCallback } from "react";

type Transfer = {
  id: number;
  from: string;
  to: string;
  token: string;
  amount: number;
  claimed: boolean;
  timestamp: number;
};

export type TxRecord = {
  hash: string;
  type: "swap" | "transfer" | "claim" | "addLiquidity" | "removeLiquidity" | "mint";
  summary: string;
  timestamp: number;
  blockNumber: number;
  status: "confirmed";
};

type DemoState = {
  isDemo: boolean;
  balances: Record<string, number>;
  transfers: Transfer[];
  nextTransferId: number;
  pools: Record<string, { reserveA: number; reserveB: number; shares: number }>;
  txHistory: TxRecord[];
};

type SwapResult = { amountOut: number; txHash: string; blockNumber: number };

type DemoContextType = DemoState & {
  getBalance: (symbol: string) => number;
  simulateSwap: (tokenIn: string, tokenOut: string, amountIn: number, onStep?: (step: string) => void) => Promise<SwapResult>;
  simulateTransfer: (token: string, to: string, amount: number, onStep?: (step: string) => void) => Promise<{ id: number; txHash: string }>;
  simulateClaim: (transferId: number) => Promise<boolean>;
  simulateAddLiquidity: (tokenA: string, tokenB: string, amountA: number, amountB: number) => Promise<void>;
  simulateRemoveLiquidity: (tokenA: string, tokenB: string, shares: number) => Promise<void>;
  mintTestTokens: () => void;
};

const DemoContext = createContext<DemoContextType | null>(null);

const INITIAL_BALANCES: Record<string, number> = {
  sETH: 2.5,
  sUSDC: 5000,
  sBTC: 0.15,
};

const INITIAL_POOLS: Record<string, { reserveA: number; reserveB: number; shares: number }> = {
  "sETH-sUSDC": { reserveA: 100, reserveB: 350000, shares: 0 },
  "sETH-sBTC": { reserveA: 500, reserveB: 25, shares: 0 },
  "sUSDC-sBTC": { reserveA: 1000000, reserveB: 15, shares: 0 },
};

function getPoolKey(a: string, b: string): string {
  return [a, b].sort().join("-");
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

function mockTxHash(): string {
  const hex = "0123456789abcdef";
  let hash = "0x";
  for (let i = 0; i < 64; i++) hash += hex[Math.floor(Math.random() * 16)];
  return hash;
}

let blockCounter = 287_431_500; // mock Arbitrum Sepolia block

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const [balances, setBalances] = useState(INITIAL_BALANCES);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [nextTransferId, setNextTransferId] = useState(1);
  const [pools, setPools] = useState(INITIAL_POOLS);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [txHistory, setTxHistory] = useState<TxRecord[]>([]);

  const addTx = useCallback((type: TxRecord["type"], summary: string) => {
    const tx: TxRecord = {
      hash: mockTxHash(),
      type,
      summary,
      timestamp: Date.now(),
      blockNumber: ++blockCounter,
      status: "confirmed",
    };
    setTxHistory((prev) => [tx, ...prev]);
    return tx;
  }, []);

  const getBalance = useCallback((symbol: string) => balances[symbol] ?? 0, [balances]);

  const simulateSwap = useCallback(
    async (tokenIn: string, tokenOut: string, amountIn: number, onStep?: (step: string) => void): Promise<SwapResult> => {
      onStep?.("Encrypting amount with FHE public key...");
      await delay(800);

      onStep?.("Submitting encrypted swap transaction...");
      await delay(600);

      const poolKey = getPoolKey(tokenIn, tokenOut);
      const pool = pools[poolKey];
      if (!pool) throw new Error("Pool not found");

      const [rIn, rOut] =
        tokenIn < tokenOut
          ? [pool.reserveA, pool.reserveB]
          : [pool.reserveB, pool.reserveA];

      const amountInWithFee = amountIn * 9970;
      const amountOut = (amountInWithFee * rOut) / (rIn * 10000 + amountInWithFee);

      onStep?.("Waiting for block confirmation...");
      await delay(500);

      setBalances((prev) => ({
        ...prev,
        [tokenIn]: Math.max(0, (prev[tokenIn] ?? 0) - amountIn),
        [tokenOut]: (prev[tokenOut] ?? 0) + amountOut,
      }));

      setPools((prev) => {
        const p = { ...prev[poolKey] };
        if (tokenIn < tokenOut) {
          p.reserveA += amountIn;
          p.reserveB -= amountOut;
        } else {
          p.reserveB += amountIn;
          p.reserveA -= amountOut;
        }
        return { ...prev, [poolKey]: p };
      });

      const tx = addTx("swap", `Swap ${amountIn} ${tokenIn} → ${amountOut.toFixed(6)} ${tokenOut}`);
      return { amountOut, txHash: tx.hash, blockNumber: tx.blockNumber };
    },
    [pools, addTx]
  );

  const simulateTransfer = useCallback(
    async (token: string, to: string, amount: number, onStep?: (step: string) => void): Promise<{ id: number; txHash: string }> => {
      onStep?.("Encrypting transfer amount...");
      await delay(700);

      onStep?.("Submitting encrypted transfer...");
      await delay(600);

      if ((balances[token] ?? 0) < amount) throw new Error("Insufficient balance");

      const id = nextTransferId;
      setNextTransferId((prev) => prev + 1);
      setBalances((prev) => ({
        ...prev,
        [token]: (prev[token] ?? 0) - amount,
      }));

      onStep?.("Waiting for confirmation...");
      await delay(400);

      setTransfers((prev) => [
        ...prev,
        { id, from: "you", to, token, amount, claimed: false, timestamp: Date.now() },
      ]);

      const tx = addTx("transfer", `Transfer ${amount} ${token} → ${to.slice(0, 8)}...`);
      return { id, txHash: tx.hash };
    },
    [balances, nextTransferId, addTx]
  );

  const simulateClaim = useCallback(
    async (transferId: number): Promise<boolean> => {
      await delay(1000);

      const transfer = transfers.find((t) => t.id === transferId && !t.claimed);
      if (!transfer) throw new Error("Transfer not found or already claimed");

      setTransfers((prev) =>
        prev.map((t) => (t.id === transferId ? { ...t, claimed: true } : t))
      );
      setBalances((prev) => ({
        ...prev,
        [transfer.token]: (prev[transfer.token] ?? 0) + transfer.amount,
      }));

      return true;
    },
    [transfers]
  );

  const simulateAddLiquidity = useCallback(
    async (tokenA: string, tokenB: string, amountA: number, amountB: number) => {
      await delay(1500);

      setBalances((prev) => ({
        ...prev,
        [tokenA]: Math.max(0, (prev[tokenA] ?? 0) - amountA),
        [tokenB]: Math.max(0, (prev[tokenB] ?? 0) - amountB),
      }));

      const poolKey = getPoolKey(tokenA, tokenB);
      setPools((prev) => {
        const existing = prev[poolKey] ?? { reserveA: 0, reserveB: 0, shares: 0 };
        return {
          ...prev,
          [poolKey]: {
            reserveA: existing.reserveA + amountA,
            reserveB: existing.reserveB + amountB,
            shares: existing.shares + Math.sqrt(amountA * amountB),
          },
        };
      });
    },
    []
  );

  const simulateRemoveLiquidity = useCallback(
    async (tokenA: string, tokenB: string, shares: number) => {
      await delay(1200);

      const poolKey = getPoolKey(tokenA, tokenB);
      const pool = pools[poolKey];
      if (!pool || pool.shares === 0) throw new Error("No liquidity to remove");

      const fraction = Math.min(shares / pool.shares, 1);
      const amountA = pool.reserveA * fraction;
      const amountB = pool.reserveB * fraction;

      setBalances((prev) => ({
        ...prev,
        [tokenA]: (prev[tokenA] ?? 0) + amountA,
        [tokenB]: (prev[tokenB] ?? 0) + amountB,
      }));

      setPools((prev) => ({
        ...prev,
        [poolKey]: {
          reserveA: pool.reserveA - amountA,
          reserveB: pool.reserveB - amountB,
          shares: pool.shares - shares,
        },
      }));
    },
    [pools]
  );

  const mintTestTokens = useCallback(() => {
    setBalances((prev) => ({
      sETH: (prev.sETH ?? 0) + 5,
      sUSDC: (prev.sUSDC ?? 0) + 10000,
      sBTC: (prev.sBTC ?? 0) + 0.5,
    }));
  }, []);

  return (
    <DemoContext.Provider
      value={{
        isDemo: true,
        balances,
        transfers,
        nextTransferId,
        pools,
        txHistory: [],
        getBalance,
        simulateSwap,
        simulateTransfer,
        simulateClaim,
        simulateAddLiquidity,
        simulateRemoveLiquidity,
        mintTestTokens,
      }}
    >
      {children}
    </DemoContext.Provider>
  );
}

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error("useDemo must be used within DemoProvider");
  return ctx;
}

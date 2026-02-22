"use client";

import { useState, useEffect } from "react";
import {
  useAccount,
  useWriteContract,
  usePublicClient,
  useReadContract,
} from "wagmi";
import { parseEther, formatEther, type Address } from "viem";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Card } from "@/components/Card";
import { Button } from "@/components/Button";
import { TokenSelect } from "@/components/TokenSelect";
import { StepIndicator } from "@/components/StepIndicator";
import {
  getContracts,
  SealedOrderBookABI,
  type TokenInfo,
} from "@/config/contracts";
import { useCofhe } from "@/hooks/useCofhe";
import { useEncryptedBalance } from "@/hooks/useEncryptedBalance";
import {
  Info,
  Lock,
  ExternalLink,
  X,
  ArrowUpDown,
} from "lucide-react";
import { toast } from "sonner";
import { extractRevertReason } from "@/lib/errors";
import { useActivityStore } from "@/stores/useActivityStore";

type TxStep = "idle" | "encrypting" | "submitting" | "confirming" | "done";
type Tab = "place" | "orders";
type Side = "buy" | "sell";

export default function TradePage() {
  const { isConnected, chain, address } = useAccount();
  const c = getContracts(chain?.id ?? 421614);
  const { encrypt128 } = useCofhe();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { addActivity } = useActivityStore();

  const [tab, setTab] = useState<Tab>("place");
  const [side, setSide] = useState<Side>("sell");
  const [tokenSell, setTokenSell] = useState<TokenInfo | null>(null);
  const [tokenBuy, setTokenBuy] = useState<TokenInfo | null>(null);
  const [price, setPrice] = useState("");
  const [amount, setAmount] = useState("");
  const [txStep, setTxStep] = useState<TxStep>("idle");
  const [lastTxHash, setLastTxHash] = useState<`0x${string}` | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);

  // My orders state
  const [myOrders, setMyOrders] = useState<
    { id: number; tokenSell: string; tokenBuy: string; active: boolean; side: number }[]
  >([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const { balance: sellBalance, isUnsealing: balanceUnsealing } =
    useEncryptedBalance(tokenSell?.address);

  // Read user order count
  const { data: orderCount } = useReadContract({
    address: c.sealedOrderBook,
    abi: SealedOrderBookABI,
    functionName: "getUserOrderCount",
    args: address ? [address] : undefined,
    query: { enabled: !!address && !!c.sealedOrderBook },
  });

  // Load user orders when count changes
  useEffect(() => {
    if (!orderCount || !address || !publicClient || !c.sealedOrderBook) return;
    const count = Number(orderCount);
    if (count === 0) {
      setMyOrders([]);
      return;
    }

    setLoadingOrders(true);
    async function loadOrders() {
      const results = [];
      for (let i = 0; i < count; i++) {
        try {
          const orderId = await publicClient!.readContract({
            address: c.sealedOrderBook!,
            abi: SealedOrderBookABI,
            functionName: "getUserOrderId",
            args: [address!, BigInt(i)],
          }) as bigint;

          const order = await publicClient!.readContract({
            address: c.sealedOrderBook!,
            abi: SealedOrderBookABI,
            functionName: "getOrder",
            args: [orderId],
          }) as [Address, Address, Address, boolean, number];

          // Find token symbols
          const sellSym =
            c.tokens.find(
              (t) => t.address.toLowerCase() === order[1].toLowerCase()
            )?.symbol ?? order[1].slice(0, 8);
          const buySym =
            c.tokens.find(
              (t) => t.address.toLowerCase() === order[2].toLowerCase()
            )?.symbol ?? order[2].slice(0, 8);

          results.push({
            id: Number(orderId),
            tokenSell: sellSym,
            tokenBuy: buySym,
            active: order[3],
            side: order[4],
          });
        } catch {
          // skip errored orders
        }
      }
      setMyOrders(results);
      setLoadingOrders(false);
    }

    loadOrders();
  }, [orderCount, address, publicClient, c.sealedOrderBook, c.tokens]);

  const handlePlaceOrder = async () => {
    if (!tokenSell || !tokenBuy || !price || !amount || !address || !publicClient)
      return;

    const priceNum = parseFloat(price);
    const amountNum = parseFloat(amount);
    if (isNaN(priceNum) || priceNum <= 0 || isNaN(amountNum) || amountNum <= 0) {
      toast.error("Enter valid price and amount");
      return;
    }

    try {
      setTxStep("encrypting");
      const priceWei = parseEther(price);
      const amountWei = parseEther(amount);

      const [encPrice, encAmount] = await Promise.all([
        encrypt128(priceWei),
        encrypt128(amountWei),
      ]);

      setTxStep("submitting");

      const sideEnum = side === "buy" ? 0 : 1;

      const gasEstimate = await publicClient.estimateContractGas({
        address: c.sealedOrderBook!,
        abi: SealedOrderBookABI,
        functionName: "placeOrder",
        args: [tokenSell.address, tokenBuy.address, encPrice, encAmount, sideEnum],
        account: address,
      });

      const hash = await writeContractAsync({
        address: c.sealedOrderBook!,
        abi: SealedOrderBookABI,
        functionName: "placeOrder",
        args: [tokenSell.address, tokenBuy.address, encPrice, encAmount, sideEnum],
        gas: gasEstimate * BigInt(150) / BigInt(100),
      });

      setLastTxHash(hash);
      setTxStep("confirming");
      addActivity({ type: "swap", txHash: hash, tokenSymbol: `${tokenSell?.symbol}/${tokenBuy?.symbol}` });
      toast.success(`Order placed! Tx: ${hash.slice(0, 10)}...${hash.slice(-8)}`);
      setTxStep("done");
      setPrice("");
      setAmount("");
    } catch (err) {
      console.error("Place order failed:", err);
      toast.error(extractRevertReason(err));
      setTxStep("idle");
    }
  };

  const handleCancel = async (orderId: number) => {
    if (!address || !publicClient) return;
    try {
      const hash = await writeContractAsync({
        address: c.sealedOrderBook!,
        abi: SealedOrderBookABI,
        functionName: "cancelOrder",
        args: [BigInt(orderId)],
      });
      toast.success(`Order cancelled! Tx: ${hash.slice(0, 10)}...`);
    } catch (err) {
      toast.error(extractRevertReason(err));
    }
  };

  // Swap tokenSell/tokenBuy when toggling side
  const toggleSide = () => {
    setSide((s) => (s === "buy" ? "sell" : "buy"));
    const tmp = tokenSell;
    setTokenSell(tokenBuy);
    setTokenBuy(tmp);
  };

  const availableTokensBuy = c.tokens.filter(
    (t) => t.symbol !== tokenSell?.symbol
  );

  const isProcessing = txStep !== "idle" && txStep !== "done";

  if (!isConnected) {
    return (
      <div className="flex min-h-[calc(100vh-6rem)] flex-col items-center justify-center gap-4">
        <h1 className="text-2xl font-semibold text-white">Connect to Trade</h1>
        <p className="text-sm text-zinc-500">
          Connect your wallet to Arbitrum Sepolia to start trading.
        </p>
        <ConnectButton />
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-6rem)] w-full flex-col items-center justify-center py-8">
      <div className="w-full max-w-[480px] space-y-3">
        <Card className="p-6">
          {/* Header */}
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-semibold text-white">Trade</h2>
              <div className="flex rounded-lg border border-zinc-800 p-0.5">
                <button
                  onClick={() => setTab("place")}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    tab === "place"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  Place Order
                </button>
                <button
                  onClick={() => setTab("orders")}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    tab === "orders"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  My Orders{myOrders.length > 0 && ` (${myOrders.length})`}
                </button>
              </div>
            </div>
            <button
              onClick={() => setInfoOpen(true)}
              className="rounded-lg p-1.5 text-zinc-600 transition-colors hover:text-zinc-300"
            >
              <Info className="h-4 w-4" />
            </button>
          </div>

          {tab === "place" && (
            <>
              {/* Buy / Sell toggle */}
              <div className="mb-4 flex rounded-lg border border-zinc-800 p-0.5">
                <button
                  onClick={() => {
                    if (side !== "buy") toggleSide();
                  }}
                  className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                    side === "buy"
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  Buy
                </button>
                <button
                  onClick={() => {
                    if (side !== "sell") toggleSide();
                  }}
                  className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                    side === "sell"
                      ? "bg-red-500/10 text-red-400"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  Sell
                </button>
              </div>

              {/* Token pair */}
              <div className="mb-4 flex items-center gap-2">
                <div className="flex-1">
                  <label className="mb-1.5 block text-xs font-medium text-zinc-500">
                    {side === "sell" ? "Selling" : "Paying with"}
                  </label>
                  <TokenSelect
                    tokens={c.tokens}
                    selected={tokenSell}
                    onChange={(t) => {
                      setTokenSell(t);
                      if (tokenBuy?.symbol === t.symbol) setTokenBuy(null);
                      setTxStep("idle");
                    }}
                  />
                </div>
                <button
                  onClick={toggleSide}
                  className="mt-5 rounded-lg border border-zinc-800 bg-zinc-900 p-2 text-zinc-500 transition-colors hover:text-zinc-300"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                </button>
                <div className="flex-1">
                  <label className="mb-1.5 block text-xs font-medium text-zinc-500">
                    {side === "sell" ? "Receiving" : "Buying"}
                  </label>
                  <TokenSelect
                    tokens={availableTokensBuy}
                    selected={tokenBuy}
                    onChange={(t) => {
                      setTokenBuy(t);
                      setTxStep("idle");
                    }}
                  />
                </div>
              </div>

              {/* Price input */}
              <div className="mb-3 rounded-xl bg-zinc-900 p-4">
                <div className="mb-1 flex items-center justify-between">
                  <p className="text-xs font-medium text-zinc-500">
                    Price per unit
                  </p>
                  <div className="flex items-center gap-1 text-xs text-zinc-600">
                    <Lock className="h-3 w-3" />
                    <span>Encrypted</span>
                  </div>
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => {
                    if (/^[0-9]*\.?[0-9]*$/.test(e.target.value)) {
                      setPrice(e.target.value);
                      setTxStep("idle");
                    }
                  }}
                  placeholder="0.0"
                  className="w-full bg-transparent text-2xl font-medium text-white outline-none placeholder:text-zinc-700"
                />
                {tokenBuy && (
                  <p className="mt-1 text-xs text-zinc-600">
                    {tokenBuy.symbol} per {tokenSell?.symbol ?? "token"}
                  </p>
                )}
              </div>

              {/* Amount input */}
              <div className="mb-3 rounded-xl bg-zinc-900 p-4">
                <div className="mb-1 flex items-center justify-between">
                  <p className="text-xs font-medium text-zinc-500">Amount</p>
                  <div className="flex items-center gap-1 text-xs text-zinc-600">
                    <Lock className="h-3 w-3" />
                    <span>Encrypted</span>
                  </div>
                </div>
                <input
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => {
                    if (/^[0-9]*\.?[0-9]*$/.test(e.target.value)) {
                      setAmount(e.target.value);
                      setTxStep("idle");
                    }
                  }}
                  placeholder="0.0"
                  className="w-full bg-transparent text-2xl font-medium text-white outline-none placeholder:text-zinc-700"
                />
                {tokenSell && (
                  <div className="mt-1 flex items-center gap-2 text-xs text-zinc-600">
                    {balanceUnsealing ? (
                      <>
                        <Lock className="h-3 w-3 animate-pulse" />
                        <span>Decrypting...</span>
                      </>
                    ) : sellBalance !== null ? (
                      <span>
                        Balance:{" "}
                        {parseFloat(formatEther(sellBalance)).toLocaleString(
                          undefined,
                          { maximumFractionDigits: 4 }
                        )}{" "}
                        {tokenSell.symbol}
                      </span>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" />
                        <span>Balance: encrypted</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Total estimate */}
              {price && amount && tokenBuy && (
                <div className="mb-4 flex items-center justify-between rounded-lg border border-zinc-800/50 px-4 py-2.5 text-sm">
                  <span className="text-zinc-500">Estimated total</span>
                  <span className="font-medium text-zinc-300">
                    ~{(parseFloat(price) * parseFloat(amount)).toLocaleString(undefined, { maximumFractionDigits: 4 })}{" "}
                    {tokenBuy.symbol}
                  </span>
                </div>
              )}

              {/* Step indicators */}
              {txStep !== "idle" && (
                <div className="mb-4 space-y-2">
                  <StepIndicator
                    label="Encrypting price & amount with FHE"
                    status={txStep === "encrypting" ? "active" : "done"}
                  />
                  <StepIndicator
                    label="Submitting order transaction"
                    status={
                      txStep === "submitting"
                        ? "active"
                        : txStep === "encrypting"
                          ? "pending"
                          : "done"
                    }
                  />
                  <StepIndicator
                    label="Waiting for confirmation"
                    status={
                      txStep === "confirming"
                        ? "active"
                        : txStep === "done"
                          ? "done"
                          : "pending"
                    }
                  />
                </div>
              )}

              <Button
                className="w-full"
                size="lg"
                onClick={handlePlaceOrder}
                disabled={
                  !tokenSell || !tokenBuy || !price || !amount || isProcessing
                }
              >
                {isProcessing ? (
                  <span className="flex items-center gap-2">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-zinc-600 border-t-transparent" />
                    {txStep === "encrypting" && "Encrypting..."}
                    {txStep === "submitting" && "Confirm in wallet..."}
                    {txStep === "confirming" && "Confirming..."}
                  </span>
                ) : side === "buy" ? (
                  `Buy${tokenBuy ? ` ${tokenBuy.symbol}` : ""}`
                ) : (
                  `Sell${tokenSell ? ` ${tokenSell.symbol}` : ""}`
                )}
              </Button>

              <p className="mt-3 text-center text-xs text-zinc-600">
                Sealed limit order. Price and amount encrypted with FHE.
              </p>
            </>
          )}

          {tab === "orders" && (
            <div className="space-y-2">
              {loadingOrders ? (
                <div className="flex items-center justify-center py-8">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-zinc-600 border-t-transparent" />
                </div>
              ) : myOrders.length === 0 ? (
                <div className="py-8 text-center text-sm text-zinc-600">
                  No orders yet. Place your first order!
                </div>
              ) : (
                myOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between rounded-xl border border-zinc-800/50 bg-zinc-900 px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          order.side === 0
                            ? "bg-emerald-500/10 text-emerald-400"
                            : "bg-red-500/10 text-red-400"
                        }`}
                      >
                        {order.side === 0 ? "Buy" : "Sell"}
                      </span>
                      <div>
                        <p className="text-sm font-medium text-white">
                          {order.tokenSell} → {order.tokenBuy}
                        </p>
                        <p className="text-xs text-zinc-600">
                          Order #{order.id} ·{" "}
                          <span className="flex items-center gap-1 inline-flex">
                            <Lock className="h-2.5 w-2.5" />
                            Price & amount encrypted
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {order.active ? (
                        <>
                          <span className="text-xs text-emerald-400">Open</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCancel(order.id)}
                          >
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-zinc-600">Closed</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </Card>

        {lastTxHash && (
          <Card>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-emerald-400">
                  Order Confirmed
                </p>
                <p className="font-mono text-xs text-zinc-600">
                  {lastTxHash.slice(0, 18)}...{lastTxHash.slice(-12)}
                </p>
              </div>
              <a
                href={`https://sepolia.arbiscan.io/tx/${lastTxHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-sm text-zinc-400 hover:text-white"
              >
                View
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </Card>
        )}
      </div>

      {/* Info Modal */}
      {infoOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/70"
            onClick={() => setInfoOpen(false)}
          />
          <div className="relative z-10 max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">
                Sealed Order Book
              </h3>
              <button
                onClick={() => setInfoOpen(false)}
                className="rounded-lg p-1 text-zinc-500 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-sm text-zinc-400">
              <div>
                <h4 className="mb-1 font-medium text-zinc-300">
                  How it works
                </h4>
                <p>
                  Unlike the AMM swap, the order book lets you place limit orders
                  with a specific price. Both your price and amount are
                  encrypted with FHE — no one can see your order details, not
                  even the network validators.
                </p>
              </div>

              <div className="rounded-lg border border-zinc-800/50 bg-zinc-900 p-3 font-mono text-xs">
                <p className="text-zinc-500">Order flow:</p>
                <p className="mt-1">1. Encrypt price + amount client-side</p>
                <p>2. Submit sealed order on-chain</p>
                <p>3. Tokens escrowed in contract</p>
                <p>4. Taker fills at encrypted price</p>
                <p>5. FHE.gte() verifies price match</p>
                <p>6. FHE.select() for silent fail if no match</p>
              </div>

              <div>
                <h4 className="mb-1 font-medium text-zinc-300">
                  Privacy guarantees
                </h4>
                <ul className="list-inside list-disc space-y-1">
                  <li>Order price is never revealed on-chain</li>
                  <li>Order amount is never revealed on-chain</li>
                  <li>Failed fills don&apos;t leak price information</li>
                  <li>No front-running — validators can&apos;t see prices</li>
                </ul>
              </div>

              <div>
                <h4 className="mb-1 font-medium text-zinc-300">
                  vs AMM Swap
                </h4>
                <p>
                  The Swap page uses a constant-product AMM (x·y=k) for instant
                  trades. The Trade page gives you precise price control with
                  limit orders — ideal for larger trades or specific price targets.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

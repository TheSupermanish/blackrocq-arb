import { Router, type Request, type Response, type Router as RouterType } from "express";
import { EventModel } from "../models/Event.js";
import { getLastIndexedBlock } from "../models/SyncState.js";
import { getCurrentBlock } from "../indexer/sync.js";
import mongoose from "mongoose";

const router: RouterType = Router();

// Cached protocol stats (refreshed every poll cycle)
let cachedStats = {
  totalTransfers: 0,
  totalSwaps: 0,
  totalLiquidityOps: 0,
  totalShielded: "0",
  totalUnshielded: "0",
  totalYieldDeposits: 0,
  totalYieldClaims: 0,
  totalXChainRelays: 0,
};

export async function refreshStats() {
  const [transfers, swaps, liquidityAdded, liquidityRemoved, shieldedAgg, unshieldedAgg, yieldDeposits, yieldClaims, xchainRelays] =
    await Promise.all([
      EventModel.countDocuments({ eventName: "TransferCreated" }),
      EventModel.countDocuments({ eventName: "Swap" }),
      EventModel.countDocuments({ eventName: "LiquidityAdded" }),
      EventModel.countDocuments({ eventName: "LiquidityRemoved" }),
      EventModel.aggregate([
        { $match: { eventName: "Shielded" } },
        {
          $group: {
            _id: null,
            total: {
              $sum: { $convert: { input: "$amount", to: "decimal", onError: 0, onNull: 0 } },
            },
          },
        },
      ]),
      EventModel.aggregate([
        { $match: { eventName: "Unshielded" } },
        {
          $group: {
            _id: null,
            total: {
              $sum: { $convert: { input: "$amount", to: "decimal", onError: 0, onNull: 0 } },
            },
          },
        },
      ]),
      EventModel.countDocuments({ eventName: "Deposited" }),
      EventModel.countDocuments({ eventName: "YieldClaimed" }),
      EventModel.countDocuments({ eventName: "ProofRelayed" }),
    ]);

  cachedStats = {
    totalTransfers: transfers,
    totalSwaps: swaps,
    totalLiquidityOps: liquidityAdded + liquidityRemoved,
    totalShielded: shieldedAgg[0]?.total?.toString() ?? "0",
    totalUnshielded: unshieldedAgg[0]?.total?.toString() ?? "0",
    totalYieldDeposits: yieldDeposits,
    totalYieldClaims: yieldClaims,
    totalXChainRelays: xchainRelays,
  };
}

// GET /api/health
router.get("/health", async (_req: Request, res: Response) => {
  try {
    const lastIndexedBlock = await getLastIndexedBlock();
    const currentBlock = await getCurrentBlock();
    const dbStatus = mongoose.connection.readyState === 1 ? "connected" : "disconnected";

    res.json({
      status: "ok",
      db: dbStatus,
      lastIndexedBlock,
      currentBlock: currentBlock.toString(),
      blocksBehind: lastIndexedBlock != null ? Number(currentBlock) - lastIndexedBlock : null,
    });
  } catch (err) {
    res.status(500).json({ status: "error", message: (err as Error).message });
  }
});

// GET /api/stats
router.get("/stats", (_req: Request, res: Response) => {
  res.json(cachedStats);
});

// GET /api/activity?user=0x...&type=all&limit=50&offset=0
router.get("/activity", async (req: Request, res: Response) => {
  try {
    const user = (req.query.user as string)?.toLowerCase();
    if (!user) {
      res.status(400).json({ error: "user query parameter is required" });
      return;
    }

    const type = req.query.type as string || "all";
    const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
    const offset = parseInt(req.query.offset as string) || 0;

    // Find events where user appears in any address field
    const userFilter = {
      $or: [
        { sender: user },
        { receiver: user },
        { user: user },
        { swapper: user },
        { provider: user },
      ],
    };

    // Optional type filter
    const typeFilter = type !== "all" ? getEventNamesForType(type) : {};

    const query = { ...userFilter, ...typeFilter };
    const events = await EventModel.find(query)
      .sort({ blockNumber: -1 })
      .skip(offset)
      .limit(limit)
      .lean();

    // Transform to activity items
    const items = events.map((event) => toActivityItem(event, user));

    res.json({ items, total: await EventModel.countDocuments(query) });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// GET /api/transfers/incoming?user=0x...
router.get("/transfers/incoming", async (req: Request, res: Response) => {
  try {
    const user = (req.query.user as string)?.toLowerCase();
    if (!user) {
      res.status(400).json({ error: "user query parameter is required" });
      return;
    }

    const created = await EventModel.find({
      eventName: "TransferCreated",
      receiver: user,
    })
      .sort({ blockNumber: -1 })
      .lean();

    // Enrich with claimed/reverted status
    const enriched = await Promise.all(
      created.map(async (event) => {
        const transferId = event.transferId;

        const [claimedEvent, revertedEvent] = await Promise.all([
          EventModel.findOne({ eventName: "TransferClaimed", transferId }).lean(),
          EventModel.findOne({ eventName: "TransferReverted", transferId }).lean(),
        ]);

        return {
          transferId: event.transferId!,
          sender: event.sender!,
          token: event.token!,
          claimed: !!claimedEvent,
          reverted: !!revertedEvent,
          blockNumber: event.blockNumber,
          txHash: event.txHash,
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// GET /api/transfers/outgoing?user=0x...
router.get("/transfers/outgoing", async (req: Request, res: Response) => {
  try {
    const user = (req.query.user as string)?.toLowerCase();
    if (!user) {
      res.status(400).json({ error: "user query parameter is required" });
      return;
    }

    const created = await EventModel.find({
      eventName: "TransferCreated",
      sender: user,
    })
      .sort({ blockNumber: -1 })
      .lean();

    const enriched = await Promise.all(
      created.map(async (event) => {
        const transferId = event.transferId;

        const [claimedEvent, revertedEvent] = await Promise.all([
          EventModel.findOne({ eventName: "TransferClaimed", transferId }).lean(),
          EventModel.findOne({ eventName: "TransferReverted", transferId }).lean(),
        ]);

        return {
          transferId: event.transferId!,
          receiver: event.receiver!,
          token: event.token!,
          claimed: !!claimedEvent,
          reverted: !!revertedEvent,
          blockNumber: event.blockNumber,
          txHash: event.txHash,
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

function getEventNamesForType(type: string): { eventName?: string | { $in: string[] } } {
  const typeMap: Record<string, string[]> = {
    transfer: ["TransferCreated", "TransferClaimed", "TransferReverted"],
    swap: ["Swap"],
    liquidity: ["LiquidityAdded", "LiquidityRemoved"],
    shield: ["Shielded", "Unshielded"],
    earn: ["Deposited", "Withdrawn", "YieldClaimed"],
    xchain: ["ProofRelayed", "TransferNotified"],
  };

  const names = typeMap[type];
  if (!names) return {};
  return { eventName: names.length === 1 ? names[0] : { $in: names } };
}

function toActivityItem(event: any, userAddress: string) {
  const base = {
    id: event.id,
    txHash: event.txHash,
    blockNumber: event.blockNumber,
  };

  switch (event.eventName) {
    case "TransferCreated": {
      const isSender = event.sender === userAddress;
      return {
        ...base,
        type: isSender ? "transfer_sent" : "transfer_received",
        token: event.token,
        counterparty: isSender ? event.receiver : event.sender,
        transferId: event.transferId,
      };
    }
    case "TransferClaimed":
      return { ...base, type: "transfer_claimed", transferId: event.transferId };
    case "TransferReverted":
      return { ...base, type: "transfer_reverted", transferId: event.transferId };
    case "Swap":
      return { ...base, type: "swap", token: event.tokenIn };
    case "LiquidityAdded":
      return { ...base, type: "liquidity_added", poolId: event.poolId };
    case "LiquidityRemoved":
      return { ...base, type: "liquidity_removed", poolId: event.poolId };
    case "Shielded":
      return { ...base, type: "shielded", token: event.encToken, amount: event.amount };
    case "Unshielded":
      return { ...base, type: "unshielded", token: event.encToken, amount: event.amount };
    case "Deposited":
      return { ...base, type: "yield_deposited", token: event.token };
    case "Withdrawn":
      return { ...base, type: "yield_withdrawn", token: event.token };
    case "YieldClaimed":
      return { ...base, type: "yield_claimed", token: event.token };
    case "ProofRelayed":
      return { ...base, type: "proof_relayed", token: event.token, dstEid: event.dstEid };
    case "TransferNotified":
      return { ...base, type: "transfer_notified", token: event.token, counterparty: event.sender === userAddress ? event.receiver : event.sender };
    default:
      return { ...base, type: event.eventName };
  }
}

export { router };

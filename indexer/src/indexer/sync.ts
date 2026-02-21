import { createPublicClient, http, parseAbiItem } from "viem";
import { arbitrumSepolia } from "viem/chains";
import { config, contracts } from "../config.js";
import { EventModel } from "../models/Event.js";
import { getLastIndexedBlock, setLastIndexedBlock } from "../models/SyncState.js";
import { processLog } from "./processor.js";
import { logger } from "../index.js";
import { refreshStats } from "../api/routes.js";

const client = createPublicClient({
  chain: arbitrumSepolia,
  transport: http(config.rpcUrl),
});

// All events we index
const eventSources = [
  {
    address: contracts.shadowTransfer as `0x${string}`,
    event: parseAbiItem("event TransferCreated(uint256 indexed transferId, address indexed sender, address indexed receiver, address token)"),
    name: "TransferCreated",
  },
  {
    address: contracts.shadowTransfer as `0x${string}`,
    event: parseAbiItem("event TransferClaimed(uint256 indexed transferId, address indexed receiver)"),
    name: "TransferClaimed",
  },
  {
    address: contracts.shadowTransfer as `0x${string}`,
    event: parseAbiItem("event TransferReverted(uint256 indexed transferId, address indexed sender)"),
    name: "TransferReverted",
  },
  {
    address: contracts.shadowSwap as `0x${string}`,
    event: parseAbiItem("event Swap(bytes32 indexed poolId, address indexed swapper, address tokenIn)"),
    name: "Swap",
  },
  {
    address: contracts.shadowSwap as `0x${string}`,
    event: parseAbiItem("event LiquidityAdded(bytes32 indexed poolId, address indexed provider)"),
    name: "LiquidityAdded",
  },
  {
    address: contracts.shadowSwap as `0x${string}`,
    event: parseAbiItem("event LiquidityRemoved(bytes32 indexed poolId, address indexed provider)"),
    name: "LiquidityRemoved",
  },
  {
    address: contracts.shadowVault as `0x${string}`,
    event: parseAbiItem("event Shielded(address indexed user, address indexed encToken, uint256 amount)"),
    name: "Shielded",
  },
  {
    address: contracts.shadowVault as `0x${string}`,
    event: parseAbiItem("event Unshielded(address indexed user, address indexed encToken, uint256 amount)"),
    name: "Unshielded",
  },
  // ShadowYieldVault events
  {
    address: contracts.shadowYieldVault as `0x${string}`,
    event: parseAbiItem("event Deposited(address indexed user, address indexed token)"),
    name: "Deposited",
  },
  {
    address: contracts.shadowYieldVault as `0x${string}`,
    event: parseAbiItem("event Withdrawn(address indexed user, address indexed token)"),
    name: "Withdrawn",
  },
  {
    address: contracts.shadowYieldVault as `0x${string}`,
    event: parseAbiItem("event YieldClaimed(address indexed user, address indexed token)"),
    name: "YieldClaimed",
  },
  // ShadowXChain events
  {
    address: contracts.shadowXChain as `0x${string}`,
    event: parseAbiItem("event ProofRelayed(uint32 indexed dstEid, address indexed user, address indexed token, uint256 threshold, bool result)"),
    name: "ProofRelayed",
  },
  {
    address: contracts.shadowXChain as `0x${string}`,
    event: parseAbiItem("event TransferNotified(uint32 indexed dstEid, address indexed sender, address indexed receiver, address token, uint256 transferId)"),
    name: "TransferNotified",
  },
] as const;

async function fetchEventsForRange(fromBlock: bigint, toBlock: bigint) {
  // Fetch all event types in parallel for this range
  const results = await Promise.all(
    eventSources.map(async (source) => {
      try {
        const logs = await client.getLogs({
          address: source.address,
          event: source.event as any,
          fromBlock,
          toBlock,
        });
        return logs.map((log) => ({ log, eventName: source.name }));
      } catch (err) {
        logger.warn({ err, event: source.name, fromBlock: fromBlock.toString(), toBlock: toBlock.toString() }, "Failed to fetch logs for event");
        return [];
      }
    })
  );

  return results.flat();
}

async function processAndStore(rawEvents: { log: any; eventName: string }[]) {
  if (rawEvents.length === 0) return 0;

  const docs = rawEvents
    .map(({ log, eventName }) => processLog(log, eventName))
    .filter((d): d is NonNullable<typeof d> => d !== null);

  if (docs.length === 0) return 0;

  // Bulk upsert — skip duplicates
  const ops = docs.map((doc) => ({
    updateOne: {
      filter: { id: doc.id },
      update: { $setOnInsert: doc },
      upsert: true,
    },
  }));

  const result = await EventModel.bulkWrite(ops, { ordered: false });
  return result.upsertedCount;
}

async function backfill(startBlock: bigint, currentBlock: bigint) {
  const { chunkSize } = config;
  let from = startBlock;

  while (from <= currentBlock) {
    const to = from + chunkSize - 1n > currentBlock ? currentBlock : from + chunkSize - 1n;
    logger.info(`Backfilling ${from} → ${to} (${((Number(from - startBlock) / Number(currentBlock - startBlock)) * 100).toFixed(1)}%)`);

    const rawEvents = await fetchEventsForRange(from, to);
    const inserted = await processAndStore(rawEvents);

    if (inserted > 0) {
      logger.info(`  Inserted ${inserted} new events`);
    }

    await setLastIndexedBlock(Number(to));
    from = to + 1n;
  }
}

export async function getCurrentBlock(): Promise<bigint> {
  return client.getBlockNumber();
}

export async function startSync() {
  const currentBlock = await getCurrentBlock();
  const lastIndexed = await getLastIndexedBlock();
  const startBlock = lastIndexed != null ? BigInt(lastIndexed) + 1n : config.deployBlock;

  logger.info({
    lastIndexedBlock: lastIndexed,
    currentBlock: currentBlock.toString(),
    blocksToSync: (currentBlock - startBlock).toString(),
  }, "Starting sync");

  // Backfill if needed
  if (startBlock <= currentBlock) {
    await backfill(startBlock, currentBlock);
    logger.info("Backfill complete");
  }

  // Refresh stats after backfill
  await refreshStats();

  // Live polling
  logger.info(`Polling every ${config.pollIntervalMs}ms`);

  const poll = async () => {
    try {
      const latest = await getCurrentBlock();
      const last = await getLastIndexedBlock();
      const from = last != null ? BigInt(last) + 1n : config.deployBlock;

      if (from <= latest) {
        const rawEvents = await fetchEventsForRange(from, latest);
        const inserted = await processAndStore(rawEvents);

        if (inserted > 0) {
          logger.info(`Polled ${from}→${latest}: ${inserted} new events`);
        }

        await setLastIndexedBlock(Number(latest));
        await refreshStats();
      }
    } catch (err) {
      logger.error({ err }, "Poll cycle failed");
    }
  };

  setInterval(poll, config.pollIntervalMs);
}

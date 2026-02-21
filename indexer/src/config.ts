import "dotenv/config";
import { parseAbi, type Abi } from "viem";

export const config = {
  mongoUri: process.env.MONGODB_URI || "mongodb://localhost:27017/blackrocq",
  rpcUrl: process.env.ARBITRUM_SEPOLIA_RPC || "https://sepolia-rollup.arbitrum.io/rpc",
  port: parseInt(process.env.PORT || "9992", 10),
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:9991",
  deployBlock: BigInt(100_000_000),
  chunkSize: BigInt(5_000_000),
  pollIntervalMs: 2_000,
} as const;

// Contract addresses on Arbitrum Sepolia
export const contracts = {
  shadowTransfer: "0x1e506382c5496848972E5a411abCcBcbC5813155" as const,
  shadowSwap: "0x20a66129DD12f27102956fa2d4cf9643F0C0ab12" as const,
  shadowVault: "0x3363250d29C34CF709aE0F07a7611834D98f573A" as const,
};

// Only the events we care about
export const shadowTransferEvents = parseAbi([
  "event TransferCreated(uint256 indexed transferId, address indexed sender, address indexed receiver, address token)",
  "event TransferClaimed(uint256 indexed transferId, address indexed receiver)",
  "event TransferReverted(uint256 indexed transferId, address indexed sender)",
]);

export const shadowSwapEvents = parseAbi([
  "event Swap(bytes32 indexed poolId, address indexed swapper, address tokenIn)",
  "event LiquidityAdded(bytes32 indexed poolId, address indexed provider)",
  "event LiquidityRemoved(bytes32 indexed poolId, address indexed provider)",
]);

export const shadowVaultEvents = parseAbi([
  "event Shielded(address indexed user, address indexed encToken, uint256 amount)",
  "event Unshielded(address indexed user, address indexed encToken, uint256 amount)",
]);

// Combined ABIs per contract (events only)
export const contractConfigs = [
  { address: contracts.shadowTransfer, abi: shadowTransferEvents as Abi, name: "ShadowTransfer" },
  { address: contracts.shadowSwap, abi: shadowSwapEvents as Abi, name: "ShadowSwap" },
  { address: contracts.shadowVault, abi: shadowVaultEvents as Abi, name: "ShadowVault" },
] as const;

import "dotenv/config";
import { parseAbi, type Abi } from "viem";

export const config = {
  mongoUri: process.env.MONGODB_URI || "mongodb://localhost:27017/blackrocq",
  rpcUrl: process.env.ARBITRUM_SEPOLIA_RPC || "https://sepolia-rollup.arbitrum.io/rpc",
  port: parseInt(process.env.PORT || "9992", 10),
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:9991",
  deployBlock: BigInt(100_000_000),
  chunkSize: BigInt(5_000_000),
  pollIntervalMs: 10_000,
} as const;

// Contract addresses on Arbitrum Sepolia — kept in sync with shared/addresses.ts
export const contracts = {
  shadowTransfer: "0x72796D97F4a6F58c47234848C041d2C5ffdDAF86" as const,
  shadowSwap: "0x8d054C20146D8B41a30DC90bc6E141F15e8F3865" as const,
  shadowVault: "0x3F7b8b3EF7350AA5342cE1515257d93978b0740C" as const,
  shadowYieldVault: "0x57b42f0699be137d0bC30b6c0dB903408074C769" as const,
  shadowXChain: "0x179FA707BE8bba20ffE59a604a05c64A281f4308" as const,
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

export const shadowYieldVaultEvents = parseAbi([
  "event Deposited(address indexed user, address indexed token)",
  "event Withdrawn(address indexed user, address indexed token)",
  "event YieldClaimed(address indexed user, address indexed token)",
]);

export const shadowXChainEvents = parseAbi([
  "event ProofRelayed(uint32 indexed dstEid, address indexed user, address indexed token, uint256 threshold, bool result)",
  "event TransferNotified(uint32 indexed dstEid, address indexed sender, address indexed receiver, address token, uint256 transferId)",
]);

// Combined ABIs per contract (events only)
export const contractConfigs = [
  { address: contracts.shadowTransfer, abi: shadowTransferEvents as Abi, name: "ShadowTransfer" },
  { address: contracts.shadowSwap, abi: shadowSwapEvents as Abi, name: "ShadowSwap" },
  { address: contracts.shadowVault, abi: shadowVaultEvents as Abi, name: "ShadowVault" },
  { address: contracts.shadowYieldVault, abi: shadowYieldVaultEvents as Abi, name: "ShadowYieldVault" },
  { address: contracts.shadowXChain, abi: shadowXChainEvents as Abi, name: "ShadowXChain" },
] as const;

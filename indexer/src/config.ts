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

// Contract addresses on Arbitrum Sepolia — must match shared/addresses.ts (421614)
export const contracts = {
  shadowTransfer: "0x4Cf651a64c30280c2C7DD4Bdead231D2D94903F8" as const,
  shadowSwap: "0x8a5437E2cF0D2b0b3D0B339ECaf6B09E7023a42e" as const,
  shadowVault: "0x9717e2E2a090066aC4bD5a3cD4588948F4D7c142" as const,
  shadowYieldVault: "0x4F8C5dF8342f06E45174C91C66300FEb7Aa392aF" as const,
  shadowXChain: "0x872b4BbE1f499F1d164B5eAeDC092fa9DA41d36C" as const,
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

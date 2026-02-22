import type { Address } from "viem";
import { addresses } from "../../../shared/addresses";

// ABIs extracted from Foundry artifacts
import EncryptedERC20ABI from "./abis/EncryptedERC20.json";
import ShadowTransferABI from "./abis/ShadowTransfer.json";
import ShadowSwapABI from "./abis/ShadowSwap.json";
import MockERC20ABI from "./abis/MockERC20.json";
import ShadowVaultABI from "./abis/ShadowVault.json";
import ShadowYieldVaultABI from "./abis/ShadowYieldVault.json";
import ShadowXChainABI from "./abis/ShadowXChain.json";
import ShadowXChainReceiverABI from "./abis/ShadowXChainReceiver.json";
import SealedOrderBookABI from "./abis/SealedOrderBook.json";

export { EncryptedERC20ABI, ShadowTransferABI, ShadowSwapABI, MockERC20ABI, ShadowVaultABI, ShadowYieldVaultABI, ShadowXChainABI, ShadowXChainReceiverABI, SealedOrderBookABI };

export type TokenInfo = {
  address: Address;
  symbol: string;
  name: string;
  decimals: number;
  icon?: string;   // path like "/tokens/eth.svg"
  color?: string;  // tailwind color class like "accent-blue"
};

export type MockTokenInfo = TokenInfo & {
  encryptedCounterpart: string; // symbol of the encrypted token (e.g. "sUSDC")
};

const addr = addresses[421614];

// Contract addresses per chain — deployed on Arbitrum Sepolia
export const contracts: Record<
  number,
  {
    tokens: TokenInfo[];
    mockTokens: MockTokenInfo[];
    shadowTransfer: Address;
    shadowSwap: Address;
    shadowVault: Address;
    shadowYieldVault: Address;
    shadowXChain: Address;
    sealedOrderBook: Address;
  }
> = {
  421614: {
    tokens: [
      {
        address: addr.sETH as Address,
        symbol: "sETH",
        name: "Shadow ETH",
        decimals: 18,
        icon: "/tokens/eth.svg",
        color: "accent-blue",
      },
      {
        address: addr.sUSDC as Address,
        symbol: "sUSDC",
        name: "Shadow USDC",
        decimals: 18,
        icon: "/tokens/usdc.svg",
        color: "primary",
      },
      {
        address: addr.sBTC as Address,
        symbol: "sBTC",
        name: "Shadow BTC",
        decimals: 18,
        icon: "/tokens/btc.svg",
        color: "orange-500",
      },
    ],
    mockTokens: [
      {
        address: addr.mUSDC as Address,
        symbol: "mUSDC",
        name: "Mock USDC",
        decimals: 18,
        encryptedCounterpart: "sUSDC",
        icon: "/tokens/usdc.svg",
        color: "primary",
      },
      {
        address: addr.mWETH as Address,
        symbol: "mWETH",
        name: "Mock WETH",
        decimals: 18,
        encryptedCounterpart: "sETH",
        icon: "/tokens/eth.svg",
        color: "accent-blue",
      },
      {
        address: addr.mWBTC as Address,
        symbol: "mWBTC",
        name: "Mock WBTC",
        decimals: 18,
        encryptedCounterpart: "sBTC",
        icon: "/tokens/btc.svg",
        color: "orange-500",
      },
    ],
    shadowTransfer: addr.ShadowTransfer as Address,
    shadowSwap: addr.ShadowSwap as Address,
    shadowVault: addr.ShadowVault as Address,
    shadowYieldVault: addr.ShadowYieldVault as Address,
    shadowXChain: addr.ShadowXChain as Address,
    sealedOrderBook: addr.SealedOrderBook as Address,
  },
};

// Approximate deploy block — used as fromBlock when filtering logs
export const SHADOW_TRANSFER_DEPLOY_BLOCK = BigInt(100_000_000);

export function getContracts(chainId: number) {
  return contracts[chainId] ?? contracts[421614];
}

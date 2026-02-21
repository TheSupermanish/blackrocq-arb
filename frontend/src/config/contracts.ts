import type { Address } from "viem";

// ABIs extracted from Foundry artifacts
import EncryptedERC20ABI from "./abis/EncryptedERC20.json";
import ShadowTransferABI from "./abis/ShadowTransfer.json";
import ShadowSwapABI from "./abis/ShadowSwap.json";
import MockERC20ABI from "./abis/MockERC20.json";
import ShadowVaultABI from "./abis/ShadowVault.json";
import ShadowYieldVaultABI from "./abis/ShadowYieldVault.json";
import ShadowXChainABI from "./abis/ShadowXChain.json";
import ShadowXChainReceiverABI from "./abis/ShadowXChainReceiver.json";

export { EncryptedERC20ABI, ShadowTransferABI, ShadowSwapABI, MockERC20ABI, ShadowVaultABI, ShadowYieldVaultABI, ShadowXChainABI, ShadowXChainReceiverABI };

export type TokenInfo = {
  address: Address;
  symbol: string;
  name: string;
  decimals: number;
};

export type MockTokenInfo = TokenInfo & {
  encryptedCounterpart: string; // symbol of the encrypted token (e.g. "sUSDC")
};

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
  }
> = {
  421614: {
    tokens: [
      {
        address: "0xEF11EdACdd8F4C954B66A524C4Fa779Ec144CAd8",
        symbol: "sETH",
        name: "Shadow ETH",
        decimals: 18,
      },
      {
        address: "0x9f3851cA8ED5C88ac600a794D356373Ff5c6e15F",
        symbol: "sUSDC",
        name: "Shadow USDC",
        decimals: 18,
      },
      {
        address: "0x64584526d31F8fAFBAD7CBBa93B892c0C45a03cf",
        symbol: "sBTC",
        name: "Shadow BTC",
        decimals: 18,
      },
    ],
    mockTokens: [
      {
        address: "0x11AaF0F4bcC078159a6B29aa562BD2Cf5dC54867",
        symbol: "mUSDC",
        name: "Mock USDC",
        decimals: 18,
        encryptedCounterpart: "sUSDC",
      },
      {
        address: "0x6bb5714a3Bc0B79E6621f557470DF0B086C15aD3",
        symbol: "mWETH",
        name: "Mock WETH",
        decimals: 18,
        encryptedCounterpart: "sETH",
      },
      {
        address: "0xe48Ab926acd63b2E8bbe07226bF512C9c893Ab02",
        symbol: "mWBTC",
        name: "Mock WBTC",
        decimals: 18,
        encryptedCounterpart: "sBTC",
      },
    ],
    shadowTransfer: "0x72796D97F4a6F58c47234848C041d2C5ffdDAF86",
    shadowSwap: "0x8d054C20146D8B41a30DC90bc6E141F15e8F3865",
    shadowVault: "0x3F7b8b3EF7350AA5342cE1515257d93978b0740C",
    shadowYieldVault: "0x57b42f0699be137d0bC30b6c0dB903408074C769",
    shadowXChain: "0x179FA707BE8bba20ffE59a604a05c64A281f4308",
  },
};

// Approximate deploy block — used as fromBlock when filtering logs
export const SHADOW_TRANSFER_DEPLOY_BLOCK = BigInt(100_000_000);

export function getContracts(chainId: number) {
  return contracts[chainId] ?? contracts[421614];
}

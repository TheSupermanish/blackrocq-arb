# Blackrocq Contracts

Solidity smart contracts using **Fhenix CoFHE** for fully homomorphic encryption on Arbitrum. Built with Foundry.

## Contracts

| Contract | Description |
|----------|-------------|
| **EncryptedERC20** | FHE-encrypted token (sETH, sUSDC, sBTC). Balances stored as `euint128`. Operator pattern for mint/burn/transfer. |
| **MockERC20** | Standard ERC20 with public mint for testnet (mUSDC, mWETH, mWBTC). |
| **ShadowVault** | Privacy gateway — shield (deposit public tokens, mint encrypted) and unshield (burn encrypted, release public). |
| **ShadowSwap** | Encrypted constant-product AMM. All reserves and amounts are FHE-encrypted. 0.3% fee. |
| **ShadowTransfer** | Private P2P transfers via escrow. Create, claim, or revert transfers with encrypted amounts. |
| **ShadowYieldVault** | Yield-bearing vault. Per-second yield accrual computed entirely on encrypted values. |
| **ShadowCreditScore** | Privacy-preserving credit scoring. Computes tier (Bronze/Silver/Gold) from encrypted balances via FHE proofs. |
| **ShadowXChain** | Cross-chain proof relay via LayerZero V2. Sends compliance proofs from Arbitrum to destination chains. |
| **ShadowXChainReceiver** | Receives and stores proofs on destination chain (Base Sepolia). |
| **DeFiPassport** | Stores user credit tiers from cross-chain relay. Used by other Base contracts. |
| **ShadowLend** | Lending protocol on Base — borrow limits based on DeFiPassport tier. |
| **AirdropVault** | Tier-based airdrop distribution on Base. |

## Key FHE Patterns

**Silent fail** — Use `FHE.select(condition, value, 0)` instead of reverts (reverting leaks balance info):
```solidity
ebool canTransfer = FHE.gte(balance, amount);
euint128 actual = FHE.select(canTransfer, amount, FHE.asEuint128(0));
```

**ACL grants** — Must call `FHE.allow()` before passing encrypted handles cross-contract:
```solidity
FHE.allow(encAmount, address(token));  // Grant token contract access
token.handleMint(user, encAmount);
```

**Operator pattern** — Only authorized contracts can call `handleTransfer`, `handleMint`, `handleBurn` on EncryptedERC20.

## Build

```bash
forge build
```

## Test

```bash
forge test -vvv

# Specific test file
forge test --match-path test/ShadowXChain.t.sol -vvv
```

7 test files covering all contracts: EncryptedERC20, ShadowVault, ShadowSwap, ShadowTransfer, ShadowYieldVault, ComplianceProof, ShadowXChain.

## Deploy

```bash
# Main deployment (tokens, vault, swap, transfer)
forge script script/Deploy.s.sol --rpc-url $RPC_URL --private-key $PRIVATE_KEY --broadcast

# Yield vault & cross-chain
forge script script/DeployRemaining.s.sol --rpc-url $RPC_URL --private-key $PRIVATE_KEY --broadcast

# Credit system (Base Sepolia)
forge script script/DeployCreditSystem.s.sol --rpc-url $BASE_RPC --private-key $PRIVATE_KEY --broadcast
```

After deploying, run `pnpm run sync:abi` from the repo root to update shared ABIs.

## Deployed Addresses (Arbitrum Sepolia)

| Contract | Address |
|----------|---------|
| sETH | `0xCA0E8E0c0b3e9C48A9856c26322FAB324101E1C4` |
| sUSDC | `0xBf45AdC6Cec82FeeE5171B0E04dD7571e2004deC` |
| sBTC | `0x81857B24524C87478876354ea0f26C91E35c51a3` |
| mUSDC | `0x2FBF9484f8884147Ae4Af7c78670Ea668C76F20b` |
| mWETH | `0x23A8f9592DD1B9B792Fa44202Db68d3B1Ceb6050` |
| mWBTC | `0x1c482a4339de85b47b168eEE5705556c0c501b4a` |
| ShadowVault | `0x9717e2E2a090066aC4bD5a3cD4588948F4D7c142` |
| ShadowSwap | `0x8a5437E2cF0D2b0b3D0B339ECaf6B09E7023a42e` |
| ShadowTransfer | `0x4Cf651a64c30280c2C7DD4Bdead231D2D94903F8` |
| ShadowYieldVault | `0x4F8C5dF8342f06E45174C91C66300FEb7Aa392aF` |
| ShadowXChain | `0x872b4BbE1f499F1d164B5eAeDC092fa9DA41d36C` |

See [CLAUDE.md](CLAUDE.md) for the full FHE library reference.

# Blackrocq

Privacy-focused DeFi platform on Arbitrum using **Fhenix CoFHE** (Fully Homomorphic Encryption). Swap, transfer, earn yield, trade limit orders, and relay compliance proofs cross-chain — all with encrypted balances that nobody can see on-chain.

**Live:** [arb.rocq.xyz](https://arb.rocq.xyz) | **Network:** Arbitrum Sepolia

---

## What It Does

| Feature | Description |
|---------|-------------|
| **Shield / Unshield** | Convert public ERC20 tokens into FHE-encrypted equivalents and back |
| **Private Swap** | Constant-product AMM where reserves and amounts are fully encrypted (0.3% fee) |
| **Private Transfer** | P2P token transfers with encrypted amounts via escrow |
| **Yield Vault** | Deposit encrypted tokens, earn yield computed entirely on ciphertext |
| **Cross-Chain Proofs** | Prove your balance exceeds a threshold and relay the boolean result to Base via LayerZero V2 |
| **Credit Scoring** | Multi-token proof system that relays a privacy-preserving credit tier cross-chain |

Everything between shield and unshield is **fully encrypted** — balances, swap amounts, transfer values, order prices, and LP positions are never visible on-chain.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                        User (Browser)                            │
│  Next.js Frontend  ←→  cofhejs SDK  ←→  Wallet (MetaMask, etc.) │
└──────────────┬────────────────────────────────┬──────────────────┘
               │                                │
┌──────────────▼────────────────────────────────▼──────────────────┐
│                      Arbitrum Sepolia                             │
│                                                                  │
│  Public Layer           ShadowVault          Private Layer       │
│  ┌─────────┐          (Privacy Gateway)      ┌──────────┐       │
│  │ mUSDC   │ ──deposit──→ ┌─────┐ ──mint───→ │ sUSDC    │       │
│  │ mWETH   │              │Vault│            │ sETH     │       │
│  │ mWBTC   │ ←─withdraw── └─────┘ ←─burn──── │ sBTC     │       │
│  └─────────┘                                 └────┬─────┘       │
│                                                    │             │
│                  ┌──────────────┬──────────────────┼┐            │
│                  ▼              ▼                   ▼             │
│            ShadowSwap   ShadowTransfer    ShadowYieldVault       │
│            (Encrypted    (Encrypted P2P)   (Encrypted Yield)     │
│              AMM)                                                │
│                                                                  │
│            ShadowXChain ──── LayerZero V2 ────→ Base Sepolia     │
│            ShadowCreditScore                   (DeFiPassport,    │
│            (FHE Proofs + Tier Relay)            ShadowLend,      │
│                                                 AirdropVault)    │
│                                                                  │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │              Fhenix CoFHE Coprocessor                      │  │
│  │  Encrypted arithmetic · Access control · Async decryption  │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Smart Contracts** | Solidity 0.8.24, Foundry, Fhenix CoFHE, OpenZeppelin, LayerZero V2 |
| **Frontend** | Next.js 15, React 19, TailwindCSS v4, wagmi v2, RainbowKit, cofhejs |
| **Indexer** | Express, MongoDB, Mongoose, viem |
| **Monorepo** | pnpm workspaces |

---

## Project Structure

```
blackrocq/
├── contracts/              # Foundry — Solidity smart contracts
│   ├── src/                # EncryptedERC20, ShadowVault, ShadowSwap, ShadowTransfer,
│   │                       # ShadowYieldVault, ShadowXChain, ShadowCreditScore,
│   │                       # DeFiPassport, ShadowLend, AirdropVault
│   ├── test/               # Forge tests with CoFHE mocks
│   └── script/             # Deployment scripts (multi-chain)
├── frontend/               # Next.js app
│   ├── src/app/            # Dashboard, Shield, Swap, Transfer, Pool,
│   │                       # Earn, Trade, XChain
│   ├── src/hooks/          # useCofhe, useEncryptedBalance, useSwap, etc.
│   ├── src/stores/         # Zustand (activity, privacy toggle)
│   └── src/providers/      # Web3Provider, DemoProvider
├── shared/                 # ABIs + deployed addresses (shared across workspaces)
├── indexer/                # Event indexer (Express + MongoDB)
├── docs/                   # Deep-dive documentation
│   ├── shield-unshield.md
│   ├── compliance-proofs.md
│   ├── xchain-relay.md
│   └── yield-vault.md
└── DEMO.md                 # Step-by-step demo guide with tx hashes
```

---

## Getting Started

### Prerequisites

- Node.js >= 18
- [pnpm](https://pnpm.io/)
- [Foundry](https://book.getfoundry.sh/getting-started/installation)
- A wallet with Arbitrum Sepolia ETH ([faucet](https://www.alchemy.com/faucets/arbitrum-sepolia))

### Install

```bash
git clone <repo-url> && cd blackrocq
pnpm install
```

### Run the Frontend

```bash
pnpm run dev:frontend
# Opens on http://localhost:9991
```

### Run Contract Tests

```bash
cd contracts
forge test -vvv
```

### Sync ABIs After Contract Changes

```bash
pnpm run sync:abi
```

---

## Smart Contracts

### Arbitrum Sepolia

| Contract | Purpose | Address |
|----------|---------|---------|
| **sETH** (EncryptedERC20) | FHE-encrypted ETH | [`0xCA0E8E...`](https://sepolia.arbiscan.io/address/0xCA0E8E0c0b3e9C48A9856c26322FAB324101E1C4) |
| **sUSDC** (EncryptedERC20) | FHE-encrypted USDC | [`0xBf45Ad...`](https://sepolia.arbiscan.io/address/0xBf45AdC6Cec82FeeE5171B0E04dD7571e2004deC) |
| **sBTC** (EncryptedERC20) | FHE-encrypted BTC | [`0x81857B...`](https://sepolia.arbiscan.io/address/0x81857B24524C87478876354ea0f26C91E35c51a3) |
| **mUSDC** (MockERC20) | Testnet faucet token | [`0x2FBF94...`](https://sepolia.arbiscan.io/address/0x2FBF9484f8884147Ae4Af7c78670Ea668C76F20b) |
| **mWETH** (MockERC20) | Testnet faucet token | [`0x23A8f9...`](https://sepolia.arbiscan.io/address/0x23A8f9592DD1B9B792Fa44202Db68d3B1Ceb6050) |
| **mWBTC** (MockERC20) | Testnet faucet token | [`0x1c482a...`](https://sepolia.arbiscan.io/address/0x1c482a4339de85b47b168eEE5705556c0c501b4a) |
| **ShadowVault** | Shield/unshield gateway | [`0x9717e2...`](https://sepolia.arbiscan.io/address/0x9717e2E2a090066aC4bD5a3cD4588948F4D7c142) |
| **ShadowSwap** | Encrypted AMM (3 pools) | [`0x8a5437...`](https://sepolia.arbiscan.io/address/0x8a5437E2cF0D2b0b3D0B339ECaf6B09E7023a42e) |
| **ShadowTransfer** | Private P2P transfers | [`0x4Cf651...`](https://sepolia.arbiscan.io/address/0x4Cf651a64c30280c2C7DD4Bdead231D2D94903F8) |
| **ShadowYieldVault** | Private yield farming | [`0x4F8C5d...`](https://sepolia.arbiscan.io/address/0x4F8C5dF8342f06E45174C91C66300FEb7Aa392aF) |
| **ShadowXChain** | Cross-chain proof relay | [`0x872b4B...`](https://sepolia.arbiscan.io/address/0x872b4BbE1f499F1d164B5eAeDC092fa9DA41d36C) |

### Base Sepolia (Cross-Chain)

| Contract | Purpose |
|----------|---------|
| **ShadowXChainReceiver** | Receives compliance proofs from Arbitrum via LayerZero |
| **DeFiPassport** | Stores credit tiers per user (Bronze / Silver / Gold) |
| **ShadowLend** | Lending with borrow limits gated by cross-chain credit tier |
| **AirdropVault** | Tier-based airdrop distribution |

---

## How FHE Privacy Works

### The Privacy Lifecycle

1. **Shield** — Lock public tokens in ShadowVault, receive FHE-encrypted equivalents (sUSDC, sETH, sBTC)
2. **Use privately** — Swap, transfer, earn yield, place orders. All operations run on encrypted values via the CoFHE coprocessor. Nobody — not even the contracts — can see your balances or amounts.
3. **Unshield** — Burn encrypted tokens, receive public tokens back. This is the only point where amounts become visible.

### Key FHE Patterns

| Pattern | How It Works |
|---------|-------------|
| **Silent fail** | `FHE.select(condition, value, 0)` instead of reverts — reverting would leak balance info |
| **ACL grants** | `FHE.allow(handle, targetContract)` before cross-contract calls — encrypted handles aren't shared by default |
| **Operator model** | Only authorized contracts (Swap, Transfer, Vault) can call `handleTransfer` / `handleMint` / `handleBurn` on EncryptedERC20 |
| **Client-side decrypt** | Only the token holder can unseal their balance via cofhejs in the browser |
| **Compliance proofs** | `proveBalanceAbove(threshold)` → FHE comparison → only boolean (true/false) is decrypted, never the actual balance |

### Cross-Chain Flow

```
Arbitrum Sepolia                           Base Sepolia
┌─────────────────────┐                   ┌──────────────────────┐
│ 1. proveBalanceAbove│                   │                      │
│    (FHE comparison) │                   │                      │
│         │           │                   │                      │
│ 2. Poll for decrypt │                   │                      │
│    (true / false)   │                   │                      │
│         │           │   LayerZero V2    │                      │
│ 3. sendProof() ─────│──────────────────→│ 4. ShadowXChain-     │
│                     │                   │    Receiver stores    │
│                     │                   │    boolean result     │
│                     │                   │         │             │
│                     │                   │ 5. Any contract can   │
│                     │                   │    query isVerified() │
└─────────────────────┘                   └──────────────────────┘
```

Encrypted handles **never leave Arbitrum**. Only the boolean proof result (or a credit tier integer) is relayed cross-chain.

---

## Frontend

### Pages

| Route | Purpose |
|-------|---------|
| `/` | Landing page with hero swap card and protocol stats |
| `/dashboard` | Encrypted balance cards with reveal toggle, faucet, activity feed |
| `/shield` | Shield (public → encrypted) and unshield (encrypted → public) |
| `/swap` | Swap encrypted tokens via the constant-product AMM |
| `/transfer` | Send and claim private P2P transfers |
| `/pool` | Add/remove liquidity to encrypted AMM pools |
| `/earn` | Deposit into yield vaults (sUSDC 5% / sETH 3% / sBTC 2% APY) |
| `/xchain` | Generate compliance proofs and relay to Base Sepolia |

### FHE Client-Side Integration

The frontend uses [cofhejs](https://github.com/FhenixProtocol/cofhejs) for client-side encryption and decryption:

```
Connect wallet → cofhejs.initializeWithViem() → Create FHE permit (signed message)
                                                          │
Encrypt: cofhejs.encrypt(Encryptable.uint128(amount)) ───→ Send to contract
Decrypt: cofhejs.unseal(encryptedHandle) ←──────────────── Read from contract
```

All amounts are encrypted in the browser **before** being sent to the chain. Only the connected wallet can decrypt its own balances.

### Privacy Toggle

A global eye icon in the navbar hides/reveals all amounts across the app — useful for screen sharing or shoulder-surfing protection. Persisted to localStorage.

---

## Development

```bash
# Run from root
pnpm run dev:frontend        # Next.js dev server (port 9991)
pnpm run dev:indexer          # Event indexer (port 9992)
pnpm run build:contracts      # forge build
pnpm run test:contracts       # forge test -vvv
pnpm run sync:abi             # Copy ABIs from Foundry to shared/
pnpm run dev                  # Start everything

# Typecheck frontend (preferred over full build)
cd frontend && pnpm tsc --noEmit
```

---

## Documentation

| Document | Topic |
|----------|-------|
| [Shield / Unshield](docs/shield-unshield.md) | Privacy on-ramp/off-ramp with architecture diagrams |
| [Compliance Proofs](docs/compliance-proofs.md) | Prove balance above threshold without revealing it |
| [Cross-Chain Relay](docs/xchain-relay.md) | LayerZero V2 proof relay from Arbitrum to Base |
| [Yield Vault](docs/yield-vault.md) | Encrypted yield farming mechanics |
| [Demo Guide](DEMO.md) | Step-by-step walkthrough with real tx hashes |
| [FHE Reference](contracts/CLAUDE.md) | CoFHE types, operations, and patterns |

---

## License

MIT

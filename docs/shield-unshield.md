# Shield / Unshield — Privacy On-Ramp & Off-Ramp

> Full documentation for the Shield/Unshield feature: architecture, contracts, user flows, technical deep-dive, and deployed addresses.

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [User Journey](#user-journey)
  - [Step 1 — Get Test Tokens](#step-1--get-test-tokens-dashboard)
  - [Step 2 — Shield (Deposit)](#step-2--shield-deposit)
  - [Step 3 — Use Privately](#step-3--use-privately)
  - [Step 4 — Unshield (Withdraw)](#step-4--unshield-withdraw)
- [How Shield Works (Technical)](#how-shield-works-technical)
- [How Unshield Works (Technical)](#how-unshield-works-technical)
- [Token Mapping](#token-mapping)
- [Contracts](#contracts)
  - [MockERC20](#mockerc20)
  - [ShadowVault](#shadowvault)
  - [Operator Authorization](#operator-authorization)
- [Privacy Model](#privacy-model)
- [FHE Access Control](#fhe-access-control)
- [Frontend Integration](#frontend-integration)
- [Deployed Addresses](#deployed-addresses-arbitrum-sepolia)
- [FAQ](#faq)

---

## Overview

**Problem**: Users have no way to go from regular tokens (USDC, WETH, WBTC) to encrypted tokens (sUSDC, sETH, sBTC) and back. The only way to get encrypted tokens was the owner-only `mint()`, making the app unusable for anyone except the deployer.

**Solution**: Shield/Unshield — a vault-based privacy gateway that lets any user:

1. **Shield** (deposit): lock regular ERC20 tokens and receive FHE-encrypted equivalents
2. **Unshield** (withdraw): burn encrypted tokens and get regular ERC20 tokens back

```mermaid
graph LR
    subgraph Public["Public (visible on-chain)"]
        mUSDC["1000 mUSDC<br/>Everyone can see"]
    end

    Shield["Shield<br/>(deposit)"]

    subgraph Private["Private (FHE encrypted)"]
        sUSDC["??? sUSDC<br/>Only you can see"]
    end

    Unshield["Unshield<br/>(withdraw)"]

    mUSDC -->|"Lock tokens"| Shield
    Shield -->|"Mint encrypted"| sUSDC
    sUSDC -->|"Burn encrypted"| Unshield
    Unshield -->|"Release tokens"| mUSDC

    style Public fill:#1a3a2a,stroke:#4ade80,color:#fff
    style Private fill:#2a1a3a,stroke:#a78bfa,color:#fff
    style Shield fill:#1a2a3a,stroke:#60a5fa,color:#fff
    style Unshield fill:#1a2a3a,stroke:#60a5fa,color:#fff
```

---

## Architecture

The system has two layers: a **public layer** (standard ERC20 tokens) and a **private layer** (FHE-encrypted tokens). The ShadowVault sits between them as the privacy gateway.

```mermaid
graph TB
    subgraph User["User (Browser)"]
        Wallet[MetaMask / Wallet]
        Frontend[Next.js Frontend]
        CofheJS[cofhejs SDK]
    end

    subgraph Arbitrum["Arbitrum Sepolia"]
        subgraph PublicLayer["Public Layer (Standard ERC20)"]
            mUSDC[mUSDC]
            mWETH[mWETH]
            mWBTC[mWBTC]
        end

        ShadowVault[ShadowVault<br/>Privacy Gateway]

        subgraph PrivateLayer["Private Layer (FHE Encrypted)"]
            sUSDC[sUSDC]
            sETH[sETH]
            sBTC[sBTC]
        end

        ShadowSwap[ShadowSwap<br/>Private AMM]
        ShadowTransfer[ShadowTransfer<br/>Private P2P]

        subgraph CoFHE["Fhenix CoFHE Coprocessor"]
            FHEOps[Encrypted Arithmetic<br/>add / sub / mul / div]
            ACL[Access Control Layer<br/>FHE.allow / FHE.allowThis]
        end
    end

    Frontend --> Wallet
    Frontend --> CofheJS
    Wallet --> ShadowVault
    Wallet --> ShadowSwap
    Wallet --> ShadowTransfer
    Wallet --> mUSDC
    Wallet --> mWETH
    Wallet --> mWBTC

    mUSDC -->|"deposit (lock)"| ShadowVault
    mWETH -->|"deposit (lock)"| ShadowVault
    mWBTC -->|"deposit (lock)"| ShadowVault

    ShadowVault -->|"handleMint"| sUSDC
    ShadowVault -->|"handleMint"| sETH
    ShadowVault -->|"handleMint"| sBTC
    ShadowVault -->|"handleBurn"| sUSDC
    ShadowVault -->|"handleBurn"| sETH
    ShadowVault -->|"handleBurn"| sBTC

    sUSDC --> ShadowSwap
    sETH --> ShadowSwap
    sBTC --> ShadowSwap

    sUSDC --> ShadowTransfer
    sETH --> ShadowTransfer
    sBTC --> ShadowTransfer

    PrivateLayer --> CoFHE

    style PublicLayer fill:#1a3a2a,stroke:#4ade80,color:#fff
    style PrivateLayer fill:#2a1a3a,stroke:#a78bfa,color:#fff
    style ShadowVault fill:#1a2a3a,stroke:#60a5fa,color:#fff
    style CoFHE fill:#3a2a1a,stroke:#fbbf24,color:#fff
```

### Contract Roles

| Contract | Role | Access |
|----------|------|--------|
| **MockERC20** (mUSDC, mWETH, mWBTC) | Public testnet faucet tokens | Anyone can mint |
| **EncryptedERC20** (sUSDC, sETH, sBTC) | FHE-encrypted token balances | Operators only for mint/burn/transfer |
| **ShadowVault** | Privacy on-ramp / off-ramp | Anyone can deposit/withdraw |
| **ShadowSwap** | Encrypted constant-product AMM | Anyone can swap |
| **ShadowTransfer** | Private P2P token transfers | Anyone can send/claim |

---

## User Journey

```mermaid
graph LR
    A["1. Faucet<br/>Get test tokens"] --> B["2. Shield<br/>Deposit into privacy"]
    B --> C["3. Use Privately<br/>Swap or Transfer"]
    C --> D["4. Unshield<br/>Withdraw back"]

    style A fill:#1a3a2a,stroke:#4ade80,color:#fff
    style B fill:#1a2a3a,stroke:#60a5fa,color:#fff
    style C fill:#2a1a3a,stroke:#a78bfa,color:#fff
    style D fill:#1a3a2a,stroke:#4ade80,color:#fff
```

### Prerequisites

- A browser wallet (MetaMask, Rabby, etc.)
- Connected to **Arbitrum Sepolia** testnet
- Some Arbitrum Sepolia ETH for gas (get from [Arbitrum faucet](https://faucet.arbitrum.io/))

### Step 1 — Get Test Tokens (Dashboard)

Go to the **Dashboard** page and use the **Mock Token Faucet**:

- Click **"Mint 10k mUSDC"** to get 10,000 Mock USDC
- Click **"Mint 5 mWETH"** to get 5 Mock WETH
- Click **"Mint 0.5 mWBTC"** to get 0.5 Mock WBTC

These are standard ERC20 tokens — your balance is publicly visible on-chain. Anyone can mint them; there's no restriction.

### Step 2 — Shield (Deposit)

Go to the **Shield** page and select the **Shield** tab:

1. Select a mock token (e.g., mUSDC)
2. Enter the amount to shield (e.g., 5000)
3. Click **"Approve + Shield"**
4. Confirm **two transactions** in your wallet:
   - First: approve the vault to spend your mUSDC
   - Second: deposit into the vault
5. Your mUSDC is locked, and you receive encrypted sUSDC

Your sUSDC balance is now **FHE-encrypted** on-chain. No one can see how much you hold.

### Step 3 — Use Privately

**Swap** (on the Swap page):

1. Select token to sell (e.g., sUSDC) and token to buy (e.g., sETH)
2. Enter the amount
3. Click **"Swap (Encrypted)"**
4. The swap happens entirely in the encrypted domain — amounts are never revealed

The swap uses an encrypted constant-product AMM (like Uniswap, but all values are FHE-encrypted). A 0.3% fee applies.

**Transfer** (on the Transfer page):

1. Select token and enter amount
2. Enter recipient address
3. Click **"Send (Encrypted)"**
4. The recipient can see a pending transfer and claim it

### Step 4 — Unshield (Withdraw)

Go to the **Shield** page and select the **Unshield** tab:

1. Select an encrypted token (e.g., sUSDC)
2. Enter the amount to withdraw
3. Click **"Unshield"**
4. Your encrypted tokens are burned and you receive regular mUSDC back

> **Privacy note**: The unshield amount is visible on-chain. This is the one point where information is revealed — it's the cost of exiting the encrypted system.

---

## How Shield Works (Technical)

When a user shields tokens, three things happen across two transactions:

```mermaid
sequenceDiagram
    actor User
    participant Wallet as MetaMask
    participant mUSDC as MockERC20 (mUSDC)
    participant Vault as ShadowVault
    participant FHE as CoFHE Coprocessor
    participant sUSDC as EncryptedERC20 (sUSDC)

    Note over User,sUSDC: Transaction 1 — Approve
    User->>Wallet: Click "Approve + Shield"
    Wallet->>mUSDC: approve(vault, 1000e18)
    mUSDC-->>Wallet: Approved

    Note over User,sUSDC: Transaction 2 — Deposit
    Wallet->>Vault: deposit(sUSDC, 1000e18)
    Vault->>mUSDC: transferFrom(user, vault, 1000e18)
    mUSDC-->>Vault: Tokens locked in vault

    Vault->>FHE: FHE.asEuint128(1000e18)
    FHE-->>Vault: encryptedAmount (handle)

    Vault->>FHE: FHE.allow(encryptedAmount, sUSDC)
    Note right of FHE: Grant sUSDC contract<br/>access to the handle

    Vault->>sUSDC: handleMint(user, encryptedAmount)
    sUSDC->>FHE: FHE.add(balance, encryptedAmount)
    FHE-->>sUSDC: newBalance (encrypted)
    sUSDC->>FHE: FHE.allowThis(newBalance)
    sUSDC->>FHE: FHE.allow(newBalance, user)

    Note over User,sUSDC: User now has encrypted sUSDC
    sUSDC-->>User: Encrypted balance updated
```

### Step-by-step breakdown

1. **User approves** the ShadowVault to spend their mUSDC (`ERC20.approve`)
2. **User calls `deposit(sUSDC_address, amount)`** on the vault
3. Vault **pulls mUSDC** from user via `transferFrom` — tokens are now locked in the vault
4. Vault **encrypts** the amount using `FHE.asEuint128(amount)` — creates an encrypted handle on the CoFHE coprocessor
5. Vault **grants access** to the sUSDC contract via `FHE.allow(encAmount, sUSDC)` — without this, the encrypted token contract can't read the handle
6. Vault calls **`sUSDC.handleMint(user, encryptedAmount)`** which adds to the user's encrypted balance using `FHE.add`
7. User now holds **encrypted sUSDC** that only they can decrypt client-side

---

## How Unshield Works (Technical)

```mermaid
sequenceDiagram
    actor User
    participant Wallet as MetaMask
    participant Vault as ShadowVault
    participant FHE as CoFHE Coprocessor
    participant sUSDC as EncryptedERC20 (sUSDC)
    participant mUSDC as MockERC20 (mUSDC)

    Note over User,mUSDC: Single Transaction — Withdraw
    User->>Wallet: Click "Unshield"
    Wallet->>Vault: withdraw(sUSDC, 500e18)

    Vault->>FHE: FHE.asEuint128(500e18)
    FHE-->>Vault: encryptedAmount (handle)

    Vault->>FHE: FHE.allow(encryptedAmount, sUSDC)
    Vault->>sUSDC: handleBurn(user, encryptedAmount)

    sUSDC->>FHE: FHE.gte(balance, encryptedAmount)
    FHE-->>sUSDC: hasBalance (encrypted bool)
    sUSDC->>FHE: FHE.select(hasBalance, amount, 0)
    FHE-->>sUSDC: burnAmount (encrypted)
    sUSDC->>FHE: FHE.sub(balance, burnAmount)
    Note right of sUSDC: Silent fail: if balance<br/>too low, burns 0

    Vault->>mUSDC: mint(user, 500e18)
    Note right of mUSDC: Testnet: mints fresh tokens<br/>Production: transfer from collateral

    mUSDC-->>User: 500 mUSDC received
```

### Step-by-step breakdown

1. **User calls `withdraw(sUSDC_address, amount)`** — the amount is plaintext (privacy tradeoff at exit)
2. Vault **encrypts** the amount and **grants** sUSDC contract access to the handle
3. Vault calls **`sUSDC.handleBurn(user, encryptedAmount)`** which subtracts from the encrypted balance
4. The burn uses **silent fail** — `FHE.select(hasBalance, amount, 0)` burns 0 if insufficient balance (preserving privacy by never reverting)
5. Vault **mints fresh mUSDC** to the user (testnet simplification)

### Privacy Boundary

Unshielding is the **only point** where amounts become public. The withdrawal amount is visible on-chain in the transaction calldata. This is an inherent privacy tradeoff — you must reveal the amount when exiting the encrypted system.

> **Production note**: In production, the vault would use `FHE.decrypt()` on the actual burned amount (which might be 0 if the user had insufficient balance) before releasing collateral. This requires an async decrypt flow across multiple transactions.

---

## Token Mapping

Each encrypted token has a corresponding mock underlying token:

```mermaid
graph LR
    mUSDC[mUSDC<br/>Mock USDC] ---|"registered pair"| sUSDC[sUSDC<br/>Shadow USDC]
    mWETH[mWETH<br/>Mock WETH] ---|"registered pair"| sETH[sETH<br/>Shadow ETH]
    mWBTC[mWBTC<br/>Mock WBTC] ---|"registered pair"| sBTC[sBTC<br/>Shadow BTC]

    style mUSDC fill:#1a3a2a,stroke:#4ade80,color:#fff
    style mWETH fill:#1a3a2a,stroke:#4ade80,color:#fff
    style mWBTC fill:#1a3a2a,stroke:#4ade80,color:#fff
    style sUSDC fill:#2a1a3a,stroke:#a78bfa,color:#fff
    style sETH fill:#2a1a3a,stroke:#a78bfa,color:#fff
    style sBTC fill:#2a1a3a,stroke:#a78bfa,color:#fff
```

Token pairs are registered by the vault owner via `registerToken(encToken, underlying)`. Only registered pairs can be shielded/unshielded.

---

## Contracts

### MockERC20

**File**: `contracts/src/MockERC20.sol`

Simple ERC20 anyone can mint on testnet. Represents the "real" tokens (USDC, WETH, WBTC) that users bring into the privacy system.

```solidity
contract MockERC20 is ERC20 {
    uint8 private _decimals;

    constructor(string memory name_, string memory symbol_, uint8 dec) ERC20(name_, symbol_) {
        _decimals = dec;
    }

    // Anyone can mint — it's a testnet faucet
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }
}
```

### ShadowVault

**File**: `contracts/src/ShadowVault.sol`

The privacy gateway. Bridges regular ERC20 tokens to/from encrypted ERC20 tokens. Must be registered as an authorized operator on each EncryptedERC20.

**Key functions:**

| Function | Description |
|----------|-------------|
| `registerToken(encToken, underlying)` | Owner registers a token pair (e.g., sUSDC ↔ mUSDC) |
| `deposit(encToken, amount)` | Shield: lock underlying, mint encrypted tokens to caller |
| `withdraw(encToken, amount)` | Unshield: burn encrypted tokens, mint underlying to caller |

**Events:**

| Event | When |
|-------|------|
| `Shielded(user, encToken, amount)` | User deposits underlying and receives encrypted tokens |
| `Unshielded(user, encToken, amount)` | User burns encrypted tokens and receives underlying |

### Operator Authorization

The encrypted tokens use an **operator pattern** to control which contracts can move balances:

```mermaid
graph LR
    Owner[Contract Owner] -->|setOperator| sUSDC[EncryptedERC20]
    sUSDC -->|"authorized"| Vault[ShadowVault]
    sUSDC -->|"authorized"| Swap[ShadowSwap]
    sUSDC -->|"authorized"| Transfer[ShadowTransfer]

    Vault -->|"handleMint / handleBurn"| sUSDC
    Swap -->|"handleTransfer"| sUSDC
    Transfer -->|"handleTransfer"| sUSDC

    style Owner fill:#fbbf24,stroke:#f59e0b,color:#000
    style sUSDC fill:#2a1a3a,stroke:#a78bfa,color:#fff
    style Vault fill:#1a2a3a,stroke:#60a5fa,color:#fff
    style Swap fill:#1a2a3a,stroke:#60a5fa,color:#fff
    style Transfer fill:#1a2a3a,stroke:#60a5fa,color:#fff
```

Only the contract owner can grant or revoke operator status. Operators can call `handleMint`, `handleBurn`, and `handleTransfer` on the encrypted tokens. The deploy script automatically sets up these authorizations.

---

## Privacy Model

```mermaid
graph TB
    subgraph Visible["Publicly Visible"]
        Shield["Shield 1000 mUSDC"]
        Unshield["Unshield 300 mUSDC"]
        TxSender["Wallet 0x20a0..."]
    end

    subgraph Hidden["Encrypted (FHE)"]
        Balance["sUSDC balance: ???"]
        Swap["Swap ??? sUSDC → ??? sETH"]
        Transfer["Transfer ??? sETH → 0x..."]
        LP["Pool share: ???"]
    end

    Shield --> Balance
    Balance --> Swap
    Balance --> Transfer
    Balance --> LP
    Swap --> Balance
    Transfer --> Balance
    Balance --> Unshield

    style Visible fill:#3a1a1a,stroke:#f87171,color:#fff
    style Hidden fill:#1a2a1a,stroke:#4ade80,color:#fff
```

### What's Private

| Action | What's Hidden |
|--------|--------------|
| **Holding tokens** | Your balance (encrypted on-chain) |
| **Swapping** | Input amount, output amount |
| **Transferring** | Amount transferred |
| **Adding liquidity** | Amounts deposited |

### What's Public

| Action | What's Visible |
|--------|---------------|
| **Shielding** | The amount being deposited |
| **Unshielding** | The amount being withdrawn |
| **Transaction sender** | Your wallet address (standard Ethereum) |
| **Contract interactions** | Which contract was called |

An observer can see that you shielded 1000 mUSDC and later unshielded 300 mUSDC, but **everything in between is encrypted**. They can't see your current balance, how many swaps you did, or how much you transferred to someone.

---

## FHE Access Control

The most subtle part of the shield flow is the **FHE access control**. When the vault creates an encrypted handle, the sUSDC contract doesn't automatically have permission to use it. The vault must explicitly call:

```solidity
euint128 encAmount = FHE.asEuint128(amount);
FHE.allow(encAmount, encToken);  // Grant sUSDC contract access to the handle
EncryptedERC20(encToken).handleMint(msg.sender, encAmount);
```

Without `FHE.allow`, `handleMint` would fail silently because the FHE coprocessor would deny the sUSDC contract access to the encrypted value.

This pattern applies everywhere in the system:
- **ShadowVault** does `FHE.allow(amount, token)` before calling `handleMint` / `handleBurn`
- **ShadowSwap** does `FHE.allow(amount, token)` before calling `handleTransfer`
- **ShadowTransfer** does `FHE.allow(amount, token)` before calling `handleTransfer`

### Viewing encrypted balances

On the Dashboard, each encrypted token has an eye icon. Click it to reveal:

1. The frontend requests an FHE permit (you sign a message in your wallet)
2. The cofhejs SDK decrypts the balance **client-side**
3. Only you can see the result — the blockchain never sees the plaintext

---

## Frontend Integration

### Pages

| Page | Route | Description |
|------|-------|-------------|
| **Dashboard** | `/dashboard` | Mock token faucet + encrypted balance cards |
| **Shield** | `/shield` | Shield tab (deposit) + Unshield tab (withdraw) |
| **Swap** | `/swap` | Private encrypted token swaps |
| **Transfer** | `/transfer` | Private P2P token transfers |
| **Pool** | `/pool` | Add/remove liquidity to AMM pools |

### Shield Page UI

Two tabs: **Shield** and **Unshield**

**Shield tab:**
- Token selector (mock tokens: mUSDC, mWETH, mWBTC)
- Amount input with regular ERC20 balance display
- "Approve + Shield" button — two-step: first ERC20 approve, then vault deposit
- Step indicator: Approving → Shielding → Done
- Success message links to swap page

**Unshield tab:**
- Token selector (encrypted tokens: sUSDC, sETH, sBTC)
- Amount input with encrypted balance display (decrypted client-side)
- Privacy warning: "Unshielding reveals the amount on-chain"
- "Unshield" button — single transaction
- Step indicator: Burning → Withdrawing → Done

### Dashboard Faucet

The dashboard faucet calls `MockERC20.mint(user, amount)` — no owner restriction. Shows regular ERC20 balances for each mock token.

### Key Files

| File | Purpose |
|------|---------|
| `contracts/src/MockERC20.sol` | Public-mint test token |
| `contracts/src/ShadowVault.sol` | Privacy vault (shield/unshield) |
| `contracts/test/ShadowVault.t.sol` | 7 tests (deposit, withdraw, full loop, etc.) |
| `contracts/script/Deploy.s.sol` | Deploys everything + registers pairs + authorizes |
| `frontend/src/app/shield/page.tsx` | Shield/Unshield page |
| `frontend/src/app/dashboard/page.tsx` | Dashboard with mock faucet |
| `frontend/src/config/contracts.ts` | ABIs, addresses, token config |

---

## Deployed Addresses (Arbitrum Sepolia)

### Encrypted Tokens (Private Layer)

| Token | Address |
|-------|---------|
| sETH | [`0xfa5899EDccB7F581D2f4233639bb7A57B62ea1A9`](https://sepolia.arbiscan.io/address/0xfa5899EDccB7F581D2f4233639bb7A57B62ea1A9) |
| sUSDC | [`0xfad812440813460fbBFAfd9d6359f55E8ab79F88`](https://sepolia.arbiscan.io/address/0xfad812440813460fbBFAfd9d6359f55E8ab79F88) |
| sBTC | [`0xAD41c65e91d935A8752b5ff2EB15DD73bB2C9565`](https://sepolia.arbiscan.io/address/0xAD41c65e91d935A8752b5ff2EB15DD73bB2C9565) |

### Mock Tokens (Public Layer)

| Token | Address |
|-------|---------|
| mUSDC | [`0x2FBF9484f8884147Ae4Af7c78670Ea668C76F20b`](https://sepolia.arbiscan.io/address/0x2FBF9484f8884147Ae4Af7c78670Ea668C76F20b) |
| mWETH | [`0x23A8f9592DD1B9B792Fa44202Db68d3B1Ceb6050`](https://sepolia.arbiscan.io/address/0x23A8f9592DD1B9B792Fa44202Db68d3B1Ceb6050) |
| mWBTC | [`0x1c482a4339de85b47b168eEE5705556c0c501b4a`](https://sepolia.arbiscan.io/address/0x1c482a4339de85b47b168eEE5705556c0c501b4a) |

### Protocol Contracts

| Contract | Address |
|----------|---------|
| ShadowVault | [`0x9717e2E2a090066aC4bD5a3cD4588948F4D7c142`](https://sepolia.arbiscan.io/address/0x9717e2E2a090066aC4bD5a3cD4588948F4D7c142) |
| ShadowSwap | [`0xE1B43e403B72CcEb9BC76b570C9Eaa6B43760A24`](https://sepolia.arbiscan.io/address/0xE1B43e403B72CcEb9BC76b570C9Eaa6B43760A24) |
| ShadowTransfer | [`0x4Cf651a64c30280c2C7DD4Bdead231D2D94903F8`](https://sepolia.arbiscan.io/address/0x4Cf651a64c30280c2C7DD4Bdead231D2D94903F8) |

---

## FAQ

**Q: Can the contract owner see my balance?**
No. FHE encryption means even the contract deployer cannot see individual balances. The encrypted values are processed by the CoFHE coprocessor without ever being decrypted on-chain.

**Q: What happens if I try to swap more than I have?**
The swap silently transfers 0 tokens. There's no revert or error — this is by design, because reverting would leak information about your balance ("they have less than X").

**Q: Are the mock tokens real money?**
No. mUSDC, mWETH, and mWBTC are testnet tokens that anyone can freely mint. They have no value. A production deployment would use actual USDC, WETH, etc.

**Q: Why does unshielding reveal the amount?**
When you exit the encrypted system, you're converting back to a standard ERC20 token which has public balances by definition. The unshield amount must be public to mint the correct number of tokens. In practice, users would unshield different amounts at different times to reduce linkability.

**Q: What if I unshield more than I have?**
The encrypted burn silently fails (burns 0), but the vault still mints the underlying tokens. This is a known **testnet simplification**. In production, the vault would use async `FHE.decrypt()` to verify the actual burned amount before releasing collateral.

**Q: Where are the diagrams?**
All diagrams are inline mermaid code blocks in this document. GitHub, GitLab, Notion, and most modern markdown viewers render them natively. No external image files needed.

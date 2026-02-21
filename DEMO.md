# Blackrocq — Demo Video Guide

**Total demo time: ~4-5 minutes**
**Live app: https://arb.rocq.xyz**

---

## Prerequisites

- MetaMask on **Arbitrum Sepolia** (chain ID: 421614)
- Arb Sepolia ETH ([Alchemy faucet](https://www.alchemy.com/faucets/arbitrum-sepolia))
- Base Sepolia ETH ([Base faucet](https://www.alchemy.com/faucets/base-sepolia)) — for Scene 10

---

## Scene 1: Connect & Dashboard (30s)

1. Open `https://arb.rocq.xyz`
2. Click **Connect Wallet** (MetaMask on Arbitrum Sepolia)
3. Show the **Dashboard** — 3 encrypted balance cards (sETH, sUSDC, sBTC)
4. Click the **eye icon** to decrypt/reveal a balance (FHE unseal)
5. Point out: _"These balances are encrypted on-chain — nobody else can see them"_

## Scene 2: Mint Mock Tokens (15s)

1. On Dashboard, scroll to **Mock Token Faucet**
2. Click **Mint 10k mUSDC**, **Mint 5 mWETH**, **Mint 0.5 mWBTC**
3. Show the mock balances update

## Scene 3: Shield Tokens (30s)

1. Go to **Shield** page (`/shield`)
2. Select **mUSDC**, enter **10000**
3. Click **Approve** (1 tx) → then **Shield** (1 tx)
4. Explain: _"This converts public mUSDC into encrypted sUSDC using FHE. The balance is now hidden on-chain."_
5. Repeat for mWETH (5) and mWBTC (0.5)

## Scene 4: Encrypted Swap (20s)

1. Go to **Swap** page (`/swap`)
2. Swap **sETH → sUSDC** (e.g. 1 sETH)
3. Show the tx succeeds
4. Explain: _"The AMM computed the swap entirely on encrypted values. Nobody saw the amounts."_

## Scene 5: Private Transfer (30s)

1. Go to **Transfer** page (`/transfer`)
2. Create a transfer: pick **sUSDC**, enter amount, paste a recipient address
3. Click **Create Transfer**
4. Show the **Transfer ID** — _"The amount is encrypted. Only the receiver can claim it."_
5. (Optional: switch accounts and claim)

## Scene 6: Liquidity Pool (15s)

1. Go to **Pool** page (`/pool`)
2. Add liquidity to **sETH/sUSDC** pool
3. Show it works — _"Encrypted LP positions"_

## Scene 7: Yield Vault (20s)

1. Go to **Earn** page (`/earn`)
2. Show APY rates read live from the contract (5% sUSDC, 3% sETH, 2% sBTC)
3. Deposit sUSDC into the yield vault
4. Explain: _"Your deposit amount is encrypted, yield accrues on ciphertext"_

## Scene 8: Compliance Proof — THE KEY DEMO (30s)

1. Go to **Compliance** page (`/compliance`)
2. Select **sUSDC**, set threshold to **1000**
3. Click **Prove Balance**
4. Show the 2-step process:
   - Step 1: FHE comparison (`proveBalanceAbove`) — compares encrypted balance vs threshold
   - Step 2: CoFHE decryption — decrypts the boolean result
5. Result: **Verified** (green) or **Not Met** (amber)
6. Explain: _"I just proved I hold more than 1000 sUSDC without revealing if it's 1001 or 1 million."_

## Scene 9: Cross-Chain Credit Relay — THE WOW MOMENT (45s)

1. Go to **XChain** page (`/xchain`)
2. Select **Base Sepolia** as destination
3. Click **Relay Proof** — show the proof being computed on Arb, then sent via LayerZero
4. Open **LayerZero Scan** link — show the message traveling between chains
5. Open **Basescan** — show the DeFi Passport received the tier:
   - Contract: [`0x6EaF84C79Cd45451bA110C1800E7076ea995155C`](https://sepolia.basescan.org/address/0x6EaF84C79Cd45451bA110C1800E7076ea995155C)
   - Go to **Read Contract** tab → call `getProfile(your_address)`
   - Shows: tier = 3 (Gold), verified = true, sourceChain = 40231 (Arb Sepolia)
6. Explain: _"Base Sepolia now knows I'm Gold tier. It has NO idea how much I actually hold."_

## Scene 10: DeFi on Base using the Passport (30s)

Show on Basescan (Read/Write Contract tabs):

### ShadowLend — [`0x0ca43877B4d34230dff818750A058f68237E2CE9`](https://sepolia.basescan.org/address/0x0ca43877B4d34230dff818750A058f68237E2CE9)
- **Read** → `borrowLimit(your_address)` → shows 10,000 (Gold tier limit)
- **Write** → `borrow(5000000000000000000000)` → borrows 5,000 CREDIT
- _"I got a loan on Base based on encrypted collateral on Arbitrum"_

### AirdropVault — [`0xA4C623Cc84346D8EA882321aF80690B6A4C3e186`](https://sepolia.basescan.org/address/0xA4C623Cc84346D8EA882321aF80690B6A4C3e186)
- **Read** → `checkEligibility(your_address)` → shows eligible, 500 CREDIT
- **Write** → `claim()` → claims airdrop
- _"Airdrop distribution without knowing anyone's actual balance"_

## Scene 11: Activity Feed (10s)

1. Go to **Activity** page (`/activity`)
2. Show all transactions: shields, swaps, transfers, yields, cross-chain relays
3. Filter by type

## Closing Narration (15s)

> "Blackrocq is a full privacy DeFi platform. 8 smart contracts, FHE encryption via Fhenix CoFHE, cross-chain credit via LayerZero. Your balances are encrypted, your swaps are private, your transfers are hidden, and your credit tier travels cross-chain without ever revealing your positions. This is the future of private DeFi."

---

## Deployed Contract Addresses

### Arbitrum Sepolia (421614)

| Contract | Address |
|----------|---------|
| sETH (EncryptedERC20) | `0xEF11EdACdd8F4C954B66A524C4Fa779Ec144CAd8` |
| sUSDC (EncryptedERC20) | `0x9f3851cA8ED5C88ac600a794D356373Ff5c6e15F` |
| sBTC (EncryptedERC20) | `0x64584526d31F8fAFBAD7CBBa93B892c0C45a03cf` |
| mUSDC (MockERC20) | `0x11AaF0F4bcC078159a6B29aa562BD2Cf5dC54867` |
| mWETH (MockERC20) | `0x6bb5714a3Bc0B79E6621f557470DF0B086C15aD3` |
| mWBTC (MockERC20) | `0xe48Ab926acd63b2E8bbe07226bF512C9c893Ab02` |
| ShadowTransfer | `0x72796D97F4a6F58c47234848C041d2C5ffdDAF86` |
| ShadowSwap | `0x8d054C20146D8B41a30DC90bc6E141F15e8F3865` |
| ShadowVault | `0x3F7b8b3EF7350AA5342cE1515257d93978b0740C` |
| ShadowYieldVault | `0x57b42f0699be137d0bC30b6c0dB903408074C769` |
| ShadowXChain | `0x179FA707BE8bba20ffE59a604a05c64A281f4308` |
| ShadowCreditScore | `0x549Dd0F8C1928e3A68599F7B1D0e471B3faF89FE` |

### Base Sepolia (84532)

| Contract | Address |
|----------|---------|
| ShadowXChainReceiver | `0x905d5ebf256e70b0d7bfaae3bba2a017cedf906c` |
| DeFiPassport | `0x6EaF84C79Cd45451bA110C1800E7076ea995155C` |
| CREDIT Token | `0xEEf0996cb3240A615E4ae0F02D91E7027e68038a` |
| ShadowLend | `0x0ca43877B4d34230dff818750A058f68237E2CE9` |
| AirdropVault | `0xA4C623Cc84346D8EA882321aF80690B6A4C3e186` |

---

## Key Transaction Hashes (verified on-chain)

### On-Chain Tests (Arb Sepolia)
| Test | Tx Hash |
|------|---------|
| MockERC20 Mint | `0x7e768abb01bbadcac823e7c2cfef4379aa0440be77f261edebf1d80a18fe06d3` |
| Compliance Proof (FHE) | `0xd890fecbf0e59208d2afb52ba9ab06c1565ee61729bf5456eea2ba008f963064` |
| XChain Proof Relay (same-chain) | `0x54398f9549f6af641aecb303e6c88d12fdcfe32f9e22652363dd1be968584fd7` |

### Cross-Chain: Arb Sepolia → Base Sepolia
| Action | Chain | Tx Hash |
|--------|-------|---------|
| Send proof to Base | Arb | `0x67bbf42bb44fe8259ee04dc4ba06fbcf97c844bb7038c6ecc932689026431658` |
| Relay GOLD credit tier | Arb | `0x8f1c352d6188f19ebbd4e9869f3bc647090217c3cfd3819d13ea36b6d81e3b73` |
| Borrow 5000 CREDIT | Base | `0x7ffd48de96f33e4e989ca48fc5d24eadd51a2ddbddd8331e174f1ed48788c322` |
| Claim 500 CREDIT airdrop | Base | `0x80a5741a5f02a7f6c1f543f888293c730433ce2529c53b0d205c439da98049e7` |

### LayerZero Scan (cross-chain message tracking)
- Proof relay: `https://testnet.layerzeroscan.com/tx/0x67bbf42bb44fe8259ee04dc4ba06fbcf97c844bb7038c6ecc932689026431658`
- Credit tier relay: `https://testnet.layerzeroscan.com/tx/0x8f1c352d6188f19ebbd4e9869f3bc647090217c3cfd3819d13ea36b6d81e3b73`

---

## Quick Test Checklist

| # | Page | Action | Expected |
|---|------|--------|----------|
| 1 | Dashboard | Connect wallet | Balance cards appear |
| 2 | Dashboard | Mint mUSDC | Mock balance increases |
| 3 | Shield | Approve + Shield | sUSDC encrypted balance appears |
| 4 | Dashboard | Click eye icon | Balance decrypts |
| 5 | Swap | Swap sETH→sUSDC | Tx succeeds |
| 6 | Transfer | Create transfer | Transfer ID generated |
| 7 | Pool | Add liquidity | Tx succeeds |
| 8 | Earn | Deposit sUSDC | Tx succeeds, APY shown |
| 9 | Compliance | Prove balance≥1000 | Shows "Verified" |
| 10 | XChain | Relay to Base | LZ Scan shows delivered |
| 11 | Basescan | Read DeFiPassport | Shows tier + verified |
| 12 | Basescan | Borrow from ShadowLend | CREDIT tokens received |
| 13 | Basescan | Claim from AirdropVault | CREDIT airdrop received |

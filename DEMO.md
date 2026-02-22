# Blackrocq — Demo Video Script

**Total demo time: ~5-6 minutes**
**Live app: https://arb.rocq.xyz**

---

## Prerequisites

- MetaMask on **Arbitrum Sepolia** (chain ID: 421614)
- Arb Sepolia ETH ([Alchemy faucet](https://www.alchemy.com/faucets/arbitrum-sepolia))
- Base Sepolia ETH ([Base faucet](https://www.alchemy.com/faucets/base-sepolia)) — for Scene 10
- Pre-shield some tokens before recording so balances aren't zero

---

## Scene 1: Landing & Connect (20s)

1. Open `https://arb.rocq.xyz`
2. Show the landing page — hero card, protocol stats, feature list
3. Click **Connect Wallet** (MetaMask on Arbitrum Sepolia)
4. Navigate to **Dashboard**

> "This is Blackrocq — a privacy DeFi platform where all balances and transactions are encrypted using Fully Homomorphic Encryption."

## Scene 2: Dashboard — Encrypted Balances (30s)

1. Show the **3 encrypted balance cards** (sETH, sUSDC, sBTC) — all display "Encrypted"
2. Click the **eye icon** on sUSDC to decrypt/reveal the balance (FHE unseal via cofhejs)
3. Toggle the **global privacy eye** in the navbar to hide all amounts
4. Toggle it back to show them

> "These balances are encrypted on-chain using FHE. Nobody — not even the contracts — can see them. Only I can decrypt my own balance in my browser."

## Scene 3: Mint Mock Tokens (15s)

1. On Dashboard, scroll to **Mock Token Faucet**
2. Click **Mint 10k mUSDC**, **Mint 5 mWETH**, **Mint 0.5 mWBTC**
3. Show the mock balances update

> "These are testnet tokens. We'll shield them next to make them private."

## Scene 4: Shield — Public to Encrypted (30s)

1. Go to **Shield** page (`/shield`)
2. Select **mUSDC**, enter **10000**
3. Click **Approve** (1 tx) → then **Shield** (1 tx)
4. Show the step indicators progressing
5. Repeat quickly for mWETH (5) and mWBTC (0.5)

> "Shielding converts public ERC20 tokens into FHE-encrypted equivalents. The amount is visible at this entry point, but from here on everything is encrypted."

## Scene 5: Encrypted Swap (25s)

1. Go to **Swap** page (`/swap`)
2. Select **sETH → sUSDC**, enter **1 sETH**
3. Show the encrypt step + tx submission
4. Tx confirms — swap complete

> "The AMM computed this entire swap on encrypted values. The reserves, the input amount, the output — all encrypted. No one can see what I swapped or how much."

## Scene 6: Private Transfer (30s)

1. Go to **Transfer** page (`/transfer`)
2. Select **sUSDC**, enter an amount, paste a recipient address
3. Click **Create Transfer**
4. Show the **Transfer ID** and the outgoing transfer in the list
5. Point out the encrypted amount display

> "This is a private P2P transfer. The amount is encrypted and escrowed on-chain. Only the recipient can claim it. No one else can see how much was sent."

## Scene 7: Add Liquidity (15s)

1. Go to **Pool** page (`/pool`)
2. Select **sETH / sUSDC** pool
3. Enter amounts and add liquidity
4. Tx confirms

> "LP positions are encrypted too. Even the pool reserves are hidden — this prevents sandwich attacks and MEV."

## Scene 8: Yield Vault (20s)

1. Go to **Earn** page (`/earn`)
2. Show APY rates from the contract: **sUSDC 5%**, **sETH 3%**, **sBTC 2%**
3. Deposit sUSDC into the vault
4. Show the deposit succeeds

> "Yield accrues entirely on encrypted values. The contract computes interest on ciphertext — your deposit amount stays private."

## Scene 9: Cross-Chain Proof Relay — THE KEY DEMO (45s)

1. Go to **XChain** page (`/xchain`)
2. Select **sUSDC**, set threshold to **1000**, destination **Base Sepolia**
3. Click **Relay Proof**
4. Show the multi-step process:
   - Step 1: **FHE comparison** — `proveBalanceAbove` runs an encrypted comparison on-chain
   - Step 2: **CoFHE decryption** — the boolean result is decrypted (takes ~2-3 min on testnet)
   - Step 3: **LayerZero relay** — the proof is sent cross-chain to Base Sepolia
5. Show the result: **Proof verified** on the source chain
6. Open the **LayerZero Scan** link to show the message traveling between chains
7. After delivery, show the **Destination Status** updating to verified

> "I just proved I hold more than 1000 sUSDC — without revealing whether it's 1001 or 1 million. And that boolean proof was relayed to Base Sepolia via LayerZero. The destination chain knows I'm compliant, but has zero knowledge of my actual balance."

## Scene 10: Third-Party Verification (15s)

1. Still on **XChain** page, scroll to the **Third-Party Verification** section
2. Paste your own address in the verifier field
3. Show the proof result and history loading from Base Sepolia

> "Anyone can verify this. A DeFi protocol on Base can check if an Arbitrum user meets compliance requirements — all without seeing their balance."

## Scene 11: DeFi on Base Using the Passport (30s)

Show on Basescan (Read/Write Contract tabs):

### ShadowLend — [`0x0ca43877B4d34230dff818750A058f68237E2CE9`](https://sepolia.basescan.org/address/0x0ca43877B4d34230dff818750A058f68237E2CE9)
- **Read** → `borrowLimit(your_address)` → shows 10,000 (Gold tier limit)
- **Write** → `borrow(5000000000000000000000)` → borrows 5,000 CREDIT

> "I got a loan on Base based on encrypted collateral on Arbitrum. The lending contract never saw my balance."

### AirdropVault — [`0xA4C623Cc84346D8EA882321aF80690B6A4C3e186`](https://sepolia.basescan.org/address/0xA4C623Cc84346D8EA882321aF80690B6A4C3e186)
- **Read** → `checkEligibility(your_address)` → shows eligible, 500 CREDIT
- **Write** → `claim()` → claims airdrop

> "Airdrop distribution based on encrypted holdings — nobody knows anyone's actual balance."

## Scene 12: Activity Feed (10s)

1. Go to **Dashboard**, scroll to **Activity**
2. Show all transactions: shields, swaps, transfers, yields, cross-chain relays
3. Filter by type (Swaps, Transfers, XChain, etc.)

> "Everything we did today is tracked locally — shields, swaps, private transfers, yield, and cross-chain relays."

## Closing (15s)

> "Blackrocq is a full privacy DeFi stack. Encrypted tokens, private swaps, encrypted yield, and cross-chain compliance — all powered by Fhenix CoFHE and LayerZero. Your balances are hidden, your swaps are private, your transfers are secret, and your credit score travels cross-chain without ever revealing your positions. This is private DeFi."

---

## Deployed Contract Addresses

### Arbitrum Sepolia (421614)

| Contract | Address |
|----------|---------|
| sETH (EncryptedERC20) | [`0xCA0E8E0c0b3e9C48A9856c26322FAB324101E1C4`](https://sepolia.arbiscan.io/address/0xCA0E8E0c0b3e9C48A9856c26322FAB324101E1C4) |
| sUSDC (EncryptedERC20) | [`0xBf45AdC6Cec82FeeE5171B0E04dD7571e2004deC`](https://sepolia.arbiscan.io/address/0xBf45AdC6Cec82FeeE5171B0E04dD7571e2004deC) |
| sBTC (EncryptedERC20) | [`0x81857B24524C87478876354ea0f26C91E35c51a3`](https://sepolia.arbiscan.io/address/0x81857B24524C87478876354ea0f26C91E35c51a3) |
| mUSDC (MockERC20) | [`0x2FBF9484f8884147Ae4Af7c78670Ea668C76F20b`](https://sepolia.arbiscan.io/address/0x2FBF9484f8884147Ae4Af7c78670Ea668C76F20b) |
| mWETH (MockERC20) | [`0x23A8f9592DD1B9B792Fa44202Db68d3B1Ceb6050`](https://sepolia.arbiscan.io/address/0x23A8f9592DD1B9B792Fa44202Db68d3B1Ceb6050) |
| mWBTC (MockERC20) | [`0x1c482a4339de85b47b168eEE5705556c0c501b4a`](https://sepolia.arbiscan.io/address/0x1c482a4339de85b47b168eEE5705556c0c501b4a) |
| ShadowTransfer | [`0x4Cf651a64c30280c2C7DD4Bdead231D2D94903F8`](https://sepolia.arbiscan.io/address/0x4Cf651a64c30280c2C7DD4Bdead231D2D94903F8) |
| ShadowSwap | [`0x8a5437E2cF0D2b0b3D0B339ECaf6B09E7023a42e`](https://sepolia.arbiscan.io/address/0x8a5437E2cF0D2b0b3D0B339ECaf6B09E7023a42e) |
| ShadowVault | [`0x9717e2E2a090066aC4bD5a3cD4588948F4D7c142`](https://sepolia.arbiscan.io/address/0x9717e2E2a090066aC4bD5a3cD4588948F4D7c142) |
| ShadowYieldVault | [`0x4F8C5dF8342f06E45174C91C66300FEb7Aa392aF`](https://sepolia.arbiscan.io/address/0x4F8C5dF8342f06E45174C91C66300FEb7Aa392aF) |
| ShadowXChain | [`0x872b4BbE1f499F1d164B5eAeDC092fa9DA41d36C`](https://sepolia.arbiscan.io/address/0x872b4BbE1f499F1d164B5eAeDC092fa9DA41d36C) |

### Base Sepolia (84532)

| Contract | Address |
|----------|---------|
| ShadowXChainReceiver | [`0xa5c42C7eb5409D516C34c5CB030304A29c80A8aD`](https://sepolia.basescan.org/address/0xa5c42C7eb5409D516C34c5CB030304A29c80A8aD) |
| DeFiPassport | [`0x6EaF84C79Cd45451bA110C1800E7076ea995155C`](https://sepolia.basescan.org/address/0x6EaF84C79Cd45451bA110C1800E7076ea995155C) |
| CREDIT Token | [`0xEEf0996cb3240A615E4ae0F02D91E7027e68038a`](https://sepolia.basescan.org/address/0xEEf0996cb3240A615E4ae0F02D91E7027e68038a) |
| ShadowLend | [`0x0ca43877B4d34230dff818750A058f68237E2CE9`](https://sepolia.basescan.org/address/0x0ca43877B4d34230dff818750A058f68237E2CE9) |
| AirdropVault | [`0xA4C623Cc84346D8EA882321aF80690B6A4C3e186`](https://sepolia.basescan.org/address/0xA4C623Cc84346D8EA882321aF80690B6A4C3e186) |

---

## Quick Test Checklist

| # | Page | Action | Expected |
|---|------|--------|----------|
| 1 | Landing | Open app, connect wallet | Dashboard loads with balance cards |
| 2 | Dashboard | Click eye icon on a balance | Balance decrypts and reveals |
| 3 | Dashboard | Toggle global privacy (navbar eye) | All amounts hide/show |
| 4 | Dashboard | Mint mUSDC from faucet | Mock balance increases |
| 5 | Shield | Approve + Shield mUSDC | sUSDC encrypted balance appears |
| 6 | Swap | Swap sETH → sUSDC | Tx succeeds, amounts encrypted |
| 7 | Transfer | Create a private transfer | Transfer ID generated, shows in list |
| 8 | Pool | Add liquidity to sETH/sUSDC | Tx succeeds |
| 9 | Earn | Deposit sUSDC into vault | Tx succeeds, APY shown |
| 10 | XChain | Prove balance >= 1000 + relay | Multi-step completes, LZ Scan shows message |
| 11 | XChain | Check third-party verification | Proof result loads from Base |
| 12 | Basescan | Read DeFiPassport `getProfile` | Shows tier + verified |
| 13 | Basescan | Borrow from ShadowLend | CREDIT tokens received |
| 14 | Basescan | Claim from AirdropVault | CREDIT airdrop received |

---

## Tips for Recording

- **Pre-fund your wallet** — Shield tokens before recording so you have encrypted balances ready
- **CoFHE decryption takes 2-3 min on testnet** — either speed up the video during the wait, or cut to a pre-completed result
- **Have two browser tabs ready** — one for the app, one for Basescan (for Scene 12)
- **Use a second wallet** for the transfer recipient if you want to show the claim flow
- **LayerZero delivery takes ~1-2 min** — have a pre-delivered proof ready to show if time is tight

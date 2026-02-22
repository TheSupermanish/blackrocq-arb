# ShadowYieldVault — Private Yield Vault

## Overview

The ShadowYieldVault is a yield-bearing vault where users deposit FHE-encrypted tokens and earn encrypted yield. Unlike traditional yield vaults where deposits and returns are publicly visible, every aspect of this vault is private:

- **Deposit amount** — encrypted, only the depositor can see it
- **Yield earned** — encrypted, computed via FHE arithmetic
- **Position size** — encrypted, no one can see your TVL contribution
- **Withdrawal amount** — encrypted, principal + yield stays private

## Architecture

```
User deposits sUSDC (encrypted)
        │
        ▼
┌─────────────────────────┐
│   ShadowYieldVault      │
│                         │
│ deposit(token, encAmt)  │──▶ EncryptedERC20.handleTransfer(user → vault)
│                         │
│ _calculateYield()       │──▶ FHE.mul(principal, yieldBps * time)
│                         │    FHE.div(result, 365_days * 10000)
│                         │
│ withdraw(token)         │──▶ EncryptedERC20.handleMint(vault, yield)
│                         │    EncryptedERC20.handleTransfer(vault → user)
│                         │
│ claimYield(token)       │──▶ Same as withdraw but keeps principal
└─────────────────────────┘
```

## User Journey

### 1. Configure Vault (Owner only)
```solidity
yieldVault.configureVault(address(sUSDC), 500); // 5% APY (500 basis points)
```

### 2. Deposit
User encrypts an amount client-side and deposits into the vault:
```solidity
// Client: encrypt amount
InEuint128 memory encAmount = encrypt(1000e18);

// Contract: deposit
yieldVault.deposit(address(sUSDC), encAmount);
```

The vault:
1. Transfers encrypted tokens from user to vault via `handleTransfer`
2. Records the encrypted deposit amount and timestamp
3. If user has an existing position, accrues yield on the old principal first

### 3. Earn Yield
Yield accrues per-second based on the configured APY:
```
yield = principal × annualYieldBps × timeElapsed / (365 days × 10000)
```

All arithmetic is done on encrypted values using FHE operations:
- `FHE.mul(principal, encYieldNumerator)`
- `FHE.div(result, encYieldDenominator)`

### 4. Withdraw
User can:
- **Withdraw all**: Get principal + accrued yield
- **Claim yield only**: Get yield while keeping principal deposited

```solidity
// Withdraw everything
yieldVault.withdraw(address(sUSDC));

// Or claim yield only
yieldVault.claimYield(address(sUSDC));
```

## Yield Source

On testnet, yield is minted as new tokens (simulated). In production, yield would come from:
- Lending protocol revenue (Aave/Compound-style)
- Staking rewards
- Protocol fee redistribution
- Real yield strategies

## Contract Reference

### `configureVault(address token, uint256 annualYieldBps)`
- **Access**: Owner only
- **Params**: Token address, yield in basis points (max 5000 = 50%)
- **Effect**: Activates vault for the token with specified APY

### `deposit(address token, InEuint128 encAmount)`
- **Access**: Anyone
- **Params**: Token to deposit, encrypted amount
- **Effect**: Transfers tokens to vault, records position, starts yield accrual
- **Event**: `Deposited(user, token)`

### `withdraw(address token)`
- **Access**: Position holder
- **Effect**: Returns principal + accrued yield, clears position
- **Event**: `Withdrawn(user, token)`

### `claimYield(address token)`
- **Access**: Position holder
- **Effect**: Returns accrued yield only, resets yield timer
- **Event**: `YieldClaimed(user, token)`

### View Functions
- `getDeposited(token, user)` → encrypted deposit amount
- `getDepositTime(token, user)` → timestamp
- `hasPosition(token, user)` → bool
- `getYieldBps(token)` → APY in basis points
- `getTotalDeposits(token)` → encrypted total TVL

## Security Considerations

1. **Overflow protection**: Yield calculation splits the multiplication to avoid FHE overflow. The plaintext multiplier (`yieldBps × timeElapsed`) stays small.

2. **Silent fail**: If FHE operations produce unexpected results (e.g., overflow), the worst case is 0 yield — never negative.

3. **Operator authorization**: Vault must be set as an authorized operator on each EncryptedERC20 to call `handleTransfer`, `handleMint`.

4. **Multiple deposits**: When a user deposits again, existing yield is accrued first and sent to the user, preventing yield loss.

## Deployed Addresses

| Contract | Address | Chain |
|----------|---------|-------|
| ShadowYieldVault | [`0x4F8C5dF8342f06E45174C91C66300FEb7Aa392aF`](https://sepolia.arbiscan.io/address/0x4F8C5dF8342f06E45174C91C66300FEb7Aa392aF) | Arbitrum Sepolia |

## Vault Configuration

| Token | APY | Basis Points |
|-------|-----|-------------|
| sUSDC | 5.00% | 500 |
| sETH | 3.00% | 300 |
| sBTC | 2.00% | 200 |

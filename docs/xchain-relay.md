# ShadowXChain - Cross-Chain FHE Proof Relay

## Overview

ShadowXChain enables FHE compliance proofs generated on Arbitrum (via Fhenix CoFHE) to be relayed to any LayerZero V2-supported destination chain. This bridges the gap between Fhenix's FHE capabilities (Arbitrum-only) and multi-chain DeFi.

## Architecture

```
Arbitrum Sepolia (FHE)                Destination Chain (Base, OP, etc.)
┌─────────────────────┐              ┌─────────────────────────┐
│  EncryptedERC20     │              │  ShadowXChainReceiver   │
│  proveBalanceAbove()│              │  (OApp Receiver)        │
│         │           │              │                         │
│         ▼           │  LayerZero   │  isProofVerified()      │
│  ShadowXChain       │──────────────│  hasTransferNotification│
│  (OApp Sender)      │   message    │  getTransferNotification│
│  sendProof()        │              │                         │
│  sendTransferNotify │              │  Stores verified proofs │
└─────────────────────┘              └─────────────────────────┘
```

## Key Constraint

FHE encrypted handles are bound to the Fhenix CoFHE coprocessor on Arbitrum. They **cannot** cross chains. ShadowXChain solves this by:

1. Computing the FHE proof on Arbitrum (encrypted comparison)
2. Decrypting only the boolean result (true/false)
3. Relaying the plaintext result cross-chain via LayerZero V2

The actual encrypted balance never leaves Arbitrum.

## Contracts

### ShadowXChain (Sender - Arbitrum)

**Deployed on:** Arbitrum Sepolia

| Function | Description |
|----------|-------------|
| `sendProof(dstEid, user, token, threshold, result)` | Relay a compliance proof to destination chain |
| `sendTransferNotify(dstEid, sender, receiver, token, transferId)` | Notify destination about a private transfer |
| `quoteProof(...)` | Get LayerZero fee for sending a proof |
| `quoteTransferNotify(...)` | Get LayerZero fee for sending a transfer notification |

### ShadowXChainReceiver (Receiver - Destination)

**Deployed on:** Base Sepolia, Optimism Sepolia, etc.

| Function | Description |
|----------|-------------|
| `isProofVerified(user, token, threshold)` | Check if user has a verified compliance proof |
| `hasTransferNotification(transferId)` | Check if a transfer notification exists |
| `getTransferNotification(transferId)` | Get transfer details |
| `getProofCount()` | Total proofs received |
| `getTransferCount()` | Total transfer notifications |

## Message Types

| Type | Code | Payload |
|------|------|---------|
| `MSG_PROOF` | 1 | `(msgType, user, token, threshold, result)` |
| `MSG_TRANSFER_NOTIFY` | 2 | `(msgType, sender, receiver, token, transferId)` |

## LayerZero Endpoint IDs

| Chain | EID |
|-------|-----|
| Arbitrum Sepolia | 40231 |
| Base Sepolia | 40245 |
| Optimism Sepolia | 40232 |
| Polygon Amoy | 40267 |

EndpointV2 address (all testnets): `0x6EDCE65403992e310A62460808c4b910D972f10f`

## User Journey

1. **Generate proof** on `/compliance` page - proves balance >= threshold via FHE
2. **Relay cross-chain** on `/xchain` page - sends proof result to destination via LayerZero
3. **Query on destination** - any contract calls `receiver.isProofVerified(user, token, threshold)`

## Integration Example

```solidity
// On Base Sepolia - a DeFi protocol checking compliance
contract BaseDeFi {
    ShadowXChainReceiver public receiver;

    function deposit(uint256 amount) external {
        // Check if user has proven balance >= 1000 on Arbitrum
        (bool verified, uint256 timestamp) = receiver.isProofVerified(
            msg.sender,
            ARBITRUM_SUSDC_ADDRESS,
            1000e18
        );
        require(verified, "Must prove compliance on Arbitrum first");
        require(block.timestamp - timestamp < 1 days, "Proof expired");

        // proceed with deposit...
    }
}
```

## Testing

Tests use LayerZero's `TestHelperOz5` framework with mock endpoints:

```bash
forge test --match-path test/ShadowXChain.t.sol -vvv
```

12 tests covering:
- Proof relay end-to-end (send on chain 1, verify on chain 2)
- Transfer notification relay
- Multiple proofs/transfers
- Proof overwriting
- Fee quoting
- Edge cases (non-existent queries, reverts)

## Deployment

After deploying both contracts, wire them as peers:

```solidity
// On Arbitrum
shadowXChain.setPeer(BASE_SEPOLIA_EID, bytes32(uint256(uint160(receiverAddress))));

// On Base Sepolia
shadowXChainReceiver.setPeer(ARB_SEPOLIA_EID, bytes32(uint256(uint160(senderAddress))));
```

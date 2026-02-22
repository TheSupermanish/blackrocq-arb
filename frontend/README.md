# Blackrocq Frontend

Next.js application for the Blackrocq privacy DeFi platform. Connects to FHE-encrypted smart contracts on Arbitrum Sepolia.

## Stack

- **Next.js 15** (App Router) + **React 19**
- **TailwindCSS v4** (CSS-based config)
- **wagmi v2** + **RainbowKit** (wallet connection)
- **cofhejs** (FHE encrypt/decrypt in browser)
- **@tanstack/react-query** (server state)
- **zustand** (client state)
- **sonner** (toasts), **lucide-react** (icons)

## Pages

| Route | Page | Description |
|-------|------|-------------|
| `/` | Landing | Hero section with protocol stats |
| `/dashboard` | Dashboard | Encrypted balance cards, eye icon to reveal, mock token faucet |
| `/shield` | Shield/Unshield | Convert public tokens to/from encrypted tokens |
| `/swap` | Swap | Encrypted constant-product AMM |
| `/transfer` | Transfer | Create/claim private P2P transfers |
| `/pool` | Pool | Add/remove liquidity to encrypted pools |
| `/earn` | Earn | Deposit into yield vaults, claim encrypted yield |
| `/compliance` | Compliance | Prove balance exceeds threshold via FHE |
| `/xchain` | Cross-Chain | Relay credit tier to Base/OP/Polygon via LayerZero |
| `/activity` | Activity | Transaction history with filters |

## Development

```bash
# Dev server (port 9991)
pnpm dev

# Typecheck (preferred over full build)
pnpm tsc --noEmit

# Production build
pnpm build
```

Or from the repo root:
```bash
pnpm run dev:frontend
```

## Key Architecture

### Providers (`src/providers/`)
- **Web3Provider** — wagmi + RainbowKit, loaded with `dynamic({ ssr: false })` to avoid WalletConnect indexedDB SSR errors
- **DemoProvider** — Simulates contract interactions when deployed addresses are zero (demo mode)

### Hooks (`src/hooks/`)
- `useEncryptedBalance` — Read encrypted balance handle via wagmi
- `useSwap`, `useTransfer`, `usePool` — Contract interaction hooks
- `useCofhe` — Initialize cofhejs SDK for FHE operations
- `useProtocolStats` — Query protocol stats from indexer
- `useUserActivity` — Fetch activity feed

### Config (`src/config/`)
- `contracts.ts` — Contract addresses, ABIs, token lists per chain
- `wagmi.ts` — RainbowKit config for Arbitrum Sepolia

### FHE Integration
1. Initialize cofhejs with viem client
2. Create FHE permit (user signs a message)
3. Encrypt: `cofhejs.encrypt([Encryptable.uint128(amount)])` before sending to contracts
4. Decrypt: `cofhejs.unseal(handle)` to reveal encrypted values client-side

## Theme

Dark theme using CSS custom properties in `globals.css`. Purple accent (`--color-accent`).

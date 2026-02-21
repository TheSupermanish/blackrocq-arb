# Frontend - Development Rules

## Stack
- Next.js 16 (App Router) + React 19
- TailwindCSS v4 (CSS-based config, no tailwind.config.js)
- RainbowKit + wagmi v2 + viem (wallet connection)
- @tanstack/react-query (data fetching)
- sonner (toasts), lucide-react (icons), clsx (classnames)

## Commands
- **Typecheck**: `pnpm tsc --noEmit` — use this to verify changes, NOT `pnpm build`
- **Dev server**: `pnpm dev` or `pnpm run dev:frontend` from root
- **Build**: `pnpm build` — only when deploying

## Architecture

### Providers (src/providers/)
- `ClientProviders.tsx` — wraps Web3Provider + DemoProvider, used in layout
- `Web3Provider.tsx` — WagmiProvider + RainbowKit (loaded with `dynamic({ ssr: false })` to prevent WalletConnect indexedDB SSR errors)
- `DemoProvider.tsx` — mock state for demo mode (balances, swaps, transfers, pools)

### Pages (src/app/)
- `/` — Landing page
- `/dashboard` — Encrypted balance cards with reveal toggle
- `/swap` — Token swap with encrypted AMM simulation
- `/transfer` — Send/claim private transfers
- `/pool` — Add/remove liquidity

### Hooks (src/hooks/)
- `useEncryptedBalance.ts` — reads encrypted balance handle via wagmi
- `useSwap.ts`, `useTransfer.ts`, `usePool.ts` — contract interaction hooks

### Config (src/config/)
- `wagmi.ts` — RainbowKit config for Arbitrum Sepolia
- `contracts.ts` — contract addresses + ABI imports (update after deployment)

## Key Patterns

### SSR Safety
WalletConnect uses `indexedDB` which doesn't exist in Node.js SSR. Always use dynamic import with `ssr: false` for Web3Provider:
```tsx
const Web3Provider = dynamic(
  () => import("./Web3Provider").then((mod) => mod.Web3Provider),
  { ssr: false }
);
```

### Demo Mode
When contracts aren't deployed (addresses are zeros), the app uses `DemoProvider` for simulated operations. Access via `useDemo()` hook.

### Theme
Dark theme using CSS custom properties defined in `globals.css`:
- `--color-background`, `--color-foreground`, `--color-card`, `--color-border`
- `--color-accent` (purple), `--color-accent-light`, `--color-muted`

### Component Conventions
- All page components are `"use client"` (needed for hooks)
- Use `Card`, `Button`, `TokenSelect`, `AmountInput` from `src/components/`
- Toast notifications via `sonner`: `toast.success()`, `toast.error()`
- Icons from `lucide-react`

## FHE Frontend Integration (for production)
When connecting to real contracts:
1. Initialize cofhejs SDK with viem client
2. Create FHE permit (user signs message)
3. Encrypt: `cofhejs.encrypt([Encryptable.uint128(amount)])` before sending to contract
4. Decrypt: `cofhejs.unseal(handle)` to reveal encrypted values client-side

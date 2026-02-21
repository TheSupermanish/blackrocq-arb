# Blackrocq - Project Rules

## Project Overview
Privacy-focused token swap & transfer platform on Arbitrum using Fhenix CoFHE (Fully Homomorphic Encryption). Monorepo with pnpm workspaces.

## Workspace Structure
```
contracts/   # Foundry - Solidity smart contracts (see contracts/CLAUDE.md for FHE rules)
frontend/    # Next.js 16 + TailwindCSS v4 + RainbowKit + wagmi v2 (see frontend/CLAUDE.md)
shared/      # ABIs + deployed addresses
```

## Development Workflow
- **Typecheck instead of build**: Use `pnpm tsc --noEmit` (in frontend/) to verify changes. Don't do full `pnpm build` unless deploying.
- **Contract tests**: `forge test -vvv` in contracts/
- **Frontend dev**: `pnpm run dev:frontend` from root
- **ABI sync**: `pnpm run sync:abi` after contract changes

## Git Conventions
- Commit messages: imperative tense, concise
- Don't commit `.env` files, Foundry `out/` or `cache_forge/`, or `node_modules/`

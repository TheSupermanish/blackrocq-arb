#!/usr/bin/env bash
set -e

trap 'kill 0' EXIT

echo "Starting Blackrocq dev environment..."

# Indexer (port 9992)
pnpm dev:indexer &

# Frontend (port 9991)
pnpm dev:frontend &

wait

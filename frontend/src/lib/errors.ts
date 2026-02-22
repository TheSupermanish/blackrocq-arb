/**
 * Extracts a human-readable error message from contract reverts and wallet errors.
 * Consolidates all known revert reasons across the protocol.
 */
export function extractRevertReason(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);

  // Wallet / user actions
  if (raw.includes("User rejected") || raw.includes("user rejected"))
    return "Transaction rejected by wallet.";
  if (raw.includes("User denied") || raw.includes("user denied"))
    return "Transaction denied by wallet.";
  if (raw.includes("insufficient funds"))
    return "Insufficient ETH for gas fees. Try increasing your gas limit.";
  if (raw.includes("gas") && (raw.includes("exceed") || raw.includes("limit") || raw.includes("too low") || raw.includes("required")))
    return "Gas estimation failed. Try increasing gas limit or adding more ETH.";
  if (raw.includes("intrinsic gas too low"))
    return "Gas too low. Try increasing the gas limit.";

  // Common contract errors
  if (raw.includes("Not authorized operator"))
    return "Token contract hasn't authorized this protocol contract. Contact the admin.";
  if (raw.includes("insufficient allowance"))
    return "Token approval failed or expired. Please try again.";

  // ShadowTransfer
  if (raw.includes("Not the receiver"))
    return "You are not the receiver of this transfer.";
  if (raw.includes("Not the sender"))
    return "You are not the sender of this transfer.";
  if (raw.includes("Already claimed"))
    return "This transfer has already been claimed.";
  if (raw.includes("Already reverted"))
    return "This transfer has already been reverted.";
  if (raw.includes("Transfer reverted"))
    return "This transfer was reverted by the sender.";
  if (raw.includes("Receiver is zero address"))
    return "Invalid receiver address.";

  // ShadowSwap / Pool
  if (raw.includes("Pool does not exist") || raw.includes("Pool not found"))
    return "No liquidity pool exists for this token pair.";
  if (raw.includes("Identical tokens"))
    return "Cannot create a pool with the same token on both sides.";
  if (raw.includes("Pool exists") || raw.includes("Pool already exists"))
    return "This pool already exists.";

  // SealedOrderBook (Trade)
  if (raw.includes("Same token"))
    return "Cannot create an order with the same token on both sides.";
  if (raw.includes("Order not active"))
    return "This order is no longer active.";
  if (raw.includes("Not order maker"))
    return "Only the order maker can cancel this order.";
  if (raw.includes("Cannot fill own order"))
    return "You cannot fill your own order.";

  // ShadowVault (Shield)
  if (raw.includes("Token not registered"))
    return "This token pair is not registered in the vault.";

  // ShadowYieldVault (Earn)
  if (raw.includes("No position"))
    return "No active deposit found for this token.";

  // Generic revert — show raw reason so user can debug
  if (raw.includes("reverted")) {
    // Try to extract the specific revert reason
    const reasonMatch = raw.match(/reason:\s*(.+?)(?:\n|$)/i)
      ?? raw.match(/reverted with reason string '(.+?)'/i)
      ?? raw.match(/error=\{[^}]*"message":"(.+?)"/i);
    const reason = reasonMatch?.[1]?.trim();
    if (reason) return `Transaction reverted: ${reason}`;
    return `Transaction reverted. Raw: ${raw.length > 200 ? raw.slice(0, 200) + "..." : raw}`;
  }

  // Truncate overly long messages (e.g. raw ABI blobs)
  if (raw.length > 200) return raw.slice(0, 200) + "...";

  return raw;
}

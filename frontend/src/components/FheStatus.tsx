"use client";

import { useCofhe } from "@/hooks/useCofhe";
import { Shield, Loader2, AlertTriangle } from "lucide-react";

export function FheStatus() {
  const { isInitialized, isInitializing, error } = useCofhe();

  if (isInitializing) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950 px-4 py-3 text-xs text-zinc-500">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>Initializing FHE encryption...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-amber-900/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-400">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>FHE init failed: {error}</span>
      </div>
    );
  }

  if (isInitialized) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-emerald-900/30 bg-emerald-950/20 px-4 py-3 text-xs text-emerald-400">
        <Shield className="h-3.5 w-3.5" />
        <span>CoFHE encryption ready</span>
      </div>
    );
  }

  return null;
}

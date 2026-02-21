"use client";

import { useCofhe } from "@/hooks/useCofhe";
import { Shield, Loader2, AlertTriangle } from "lucide-react";

export function FheStatus() {
  const { isInitialized, isInitializing, error } = useCofhe();

  if (isInitializing) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-surface-dark/80 px-4 py-3 text-xs text-muted backdrop-blur-2xl">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        <span>Initializing FHE encryption...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-orange-500/20 bg-orange-500/5 px-4 py-3 text-xs text-orange-400 backdrop-blur-2xl">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>FHE init failed: {error}</span>
      </div>
    );
  }

  if (isInitialized) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-success/20 bg-success/5 px-4 py-3 text-xs text-success backdrop-blur-2xl">
        <Shield className="h-3.5 w-3.5" />
        <span>CoFHE encryption ready</span>
      </div>
    );
  }

  return null;
}

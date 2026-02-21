"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { type TokenInfo } from "@/config/contracts";

type TokenSelectProps = {
  tokens: TokenInfo[];
  selected: TokenInfo | null;
  onChange: (token: TokenInfo) => void;
  label?: string;
};

export function TokenSelect({
  tokens,
  selected,
  onChange,
  label,
}: TokenSelectProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={ref} className="relative">
      {label && (
        <label className="mb-2 block text-xs font-medium text-muted">
          {label}
        </label>
      )}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-4 py-2.5 text-sm font-medium transition-all hover:border-accent-blue/40 hover:bg-white/5"
      >
        <span className={selected ? "text-foreground" : "text-muted"}>
          {selected?.symbol ?? "Select token"}
        </span>
        <ChevronDown className="h-4 w-4 text-muted" />
      </button>
      {open && (
        <div className="absolute top-full left-0 z-50 mt-2 min-w-[200px] rounded-2xl border border-white/10 bg-surface-dark p-2 shadow-card backdrop-blur-xl">
          {tokens.map((token) => (
            <button
              key={token.symbol}
              onClick={() => {
                onChange(token);
                setOpen(false);
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-white/5"
            >
              <span className="font-medium text-foreground">
                {token.symbol}
              </span>
              <span className="text-muted">{token.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

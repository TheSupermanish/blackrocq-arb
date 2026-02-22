"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { type TokenInfo } from "@/config/contracts";
import { TokenIcon } from "@/components/TokenIcon";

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
        <label className="mb-2 block text-xs font-medium text-slate-500">
          {label}
        </label>
      )}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-full border border-white/10 bg-black/40 py-1.5 pl-2 pr-3 text-sm font-semibold transition-all hover:border-white/20 hover:bg-black/60 hover:shadow-[0_0_12px_rgba(99,102,241,0.15)]"
      >
        {selected ? (
          <>
            <TokenIcon token={selected} size="sm" />
            <span className="text-white">{selected.symbol}</span>
          </>
        ) : (
          <span className="text-slate-500">Select token</span>
        )}
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>
      {open && (
        <div className="absolute top-full right-0 z-50 mt-2 min-w-[220px] rounded-2xl border border-white/10 bg-surface-dark/95 p-1.5 shadow-2xl backdrop-blur-xl">
          {tokens.map((token) => (
            <button
              key={token.symbol}
              onClick={() => {
                onChange(token);
                setOpen(false);
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-all hover:bg-white/5"
            >
              <TokenIcon token={token} size="sm" />
              <span className="font-semibold text-white">
                {token.symbol}
              </span>
              <span className="text-slate-500">{token.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

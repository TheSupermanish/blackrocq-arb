"use client";

import { clsx } from "clsx";

type Tab = {
  key: string;
  label: string;
  icon?: React.ReactNode;
};

type TabGroupProps = {
  tabs: Tab[];
  activeKey: string;
  onChange: (key: string) => void;
};

export function TabGroup({ tabs, activeKey, onChange }: TabGroupProps) {
  return (
    <div className="flex gap-1 rounded-2xl border border-white/5 bg-surface-card/60 p-1">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          onClick={() => onChange(tab.key)}
          className={clsx(
            "flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-all",
            activeKey === tab.key
              ? "bg-white/10 text-white shadow-sm"
              : "text-muted hover:text-foreground hover:bg-white/5"
          )}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </div>
  );
}

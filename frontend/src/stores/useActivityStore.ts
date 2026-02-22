"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ActivityType } from "@/types/activity";

export type LocalActivity = {
  id: string;
  type: ActivityType;
  txHash: string;
  tokenSymbol?: string;
  counterparty?: string;
  amount?: string; // stored as string for JSON serialization
  transferId?: string;
  timestamp: number; // Date.now()
};

type ActivityStore = {
  activities: LocalActivity[];
  addActivity: (activity: Omit<LocalActivity, "id" | "timestamp">) => void;
  clearAll: () => void;
};

export const useActivityStore = create<ActivityStore>()(
  persist(
    (set) => ({
      activities: [],
      addActivity: (activity) =>
        set((state) => ({
          activities: [
            {
              ...activity,
              id: `${activity.txHash}-${Date.now()}`,
              timestamp: Date.now(),
            },
            ...state.activities,
          ].slice(0, 200), // keep last 200
        })),
      clearAll: () => set({ activities: [] }),
    }),
    {
      name: "blackrocq-activity",
    }
  )
);

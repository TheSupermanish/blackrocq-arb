import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

type PrivacyState = {
  /** Global hide-all toggle (shoulder-surfing protection) */
  globalHidden: boolean;
  /** Array of activity item IDs whose amounts have been individually revealed */
  revealedItems: string[];

  toggleGlobal: () => void;
  revealItem: (id: string) => void;
  hideItem: (id: string) => void;
};

export const usePrivacyStore = create<PrivacyState>()(
  persist(
    (set) => ({
      globalHidden: true,
      revealedItems: [] as string[],

      toggleGlobal: () => set((s) => ({ globalHidden: !s.globalHidden })),

      revealItem: (id) =>
        set((s) =>
          s.revealedItems.includes(id)
            ? s
            : { revealedItems: [...s.revealedItems, id] }
        ),

      hideItem: (id) =>
        set((s) => ({
          revealedItems: s.revealedItems.filter((x) => x !== id),
        })),
    }),
    {
      name: "blackrocq-privacy",
      storage: createJSONStorage(() =>
        typeof window !== "undefined" ? localStorage : {
          getItem: () => null,
          setItem: () => {},
          removeItem: () => {},
        }
      ),
    }
  )
);

"use client";

import { Web3Provider } from "./Web3Provider";
import { DemoProvider } from "./DemoProvider";
import { Navbar } from "@/components/Navbar";
import { AnimatedBackground } from "@/components/AnimatedBackground";
import { Toaster } from "sonner";

export function ClientProviders({ children }: { children: React.ReactNode }) {
  return (
    <Web3Provider>
      <DemoProvider>
        <AnimatedBackground />
        <div className="relative z-10">
          <Navbar />
          <main className="min-h-[calc(100vh-6rem)] px-4 sm:px-6">
            {children}
          </main>
        </div>
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            style: {
              background: "#181921",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "#ededed",
            },
          }}
        />
      </DemoProvider>
    </Web3Provider>
  );
}

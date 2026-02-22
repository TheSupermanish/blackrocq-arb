import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { ClientProviders } from "@/providers/ClientProviders";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Blackrocq - Private Token Swap & Transfer",
  description:
    "Privacy-focused token swap and transfer platform powered by Fhenix CoFHE on Arbitrum",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} font-sans antialiased selection:bg-zinc-700 selection:text-white`}
      >
        <ClientProviders>{children}</ClientProviders>
      </body>
    </html>
  );
}

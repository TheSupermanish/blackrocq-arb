"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { Shield, FlaskConical, Eye, EyeOff, Menu, X, MoreHorizontal } from "lucide-react";
import { clsx } from "clsx";
import { usePrivacyStore } from "@/stores/usePrivacyStore";

const primaryLinks = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/shield", label: "Shield" },
  { href: "/swap", label: "Swap" },
  { href: "/transfer", label: "Transfer" },
];

const moreLinks = [
  { href: "/pool", label: "Pool" },
  { href: "/earn", label: "Earn" },
  { href: "/compliance", label: "Compliance" },
  { href: "/xchain", label: "XChain" },
  { href: "/activity", label: "Activity" },
];

const navLinks = [...primaryLinks, ...moreLinks];

export function Navbar() {
  const pathname = usePathname();
  const { globalHidden, toggleGlobal } = usePrivacyStore();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close menus on route change
  useEffect(() => {
    setMobileOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  // Close "more" dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    }
    if (moreOpen) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [moreOpen]);

  return (
    <>
      {/* Navbar */}
      <header
        className={clsx(
          "fixed top-0 left-0 right-0 z-50 px-4 transition-all duration-700 ease-[cubic-bezier(0.25,0.46,0.45,0.94)]",
          scrolled ? "pt-3" : "pt-10"
        )}
      >
        {/* Testnet banner — pinned to very top */}
        <div
          className={clsx(
            "fixed top-0 left-0 right-0 z-[51] flex items-center justify-center gap-2 bg-primary/10 px-4 py-1.5 text-xs text-primary transition-all duration-500 ease-[cubic-bezier(0.25,0.46,0.45,0.94)]",
            scrolled ? "-translate-y-full opacity-0" : "translate-y-0 opacity-100"
          )}
        >
          <FlaskConical className="h-3.5 w-3.5" />
          <span>Arbitrum Sepolia Testnet - Real FHE-encrypted transactions via CoFHE</span>
        </div>
        <div className="relative mx-auto w-fit">
          {/* Pill background — fades in/out independently */}
          <div
            className={clsx(
              "absolute inset-0 rounded-2xl border bg-surface-dark/80 shadow-card backdrop-blur-2xl transition-all duration-700 ease-[cubic-bezier(0.25,0.46,0.45,0.94)]",
              scrolled
                ? "scale-100 border-white/10 opacity-100"
                : "scale-[1.02] border-transparent opacity-0"
            )}
          />

          {/* Content — always same layout, just padding changes */}
          <div
            className={clsx(
              "relative flex items-center justify-between gap-1 transition-all duration-700 ease-[cubic-bezier(0.25,0.46,0.45,0.94)]",
              scrolled ? "px-5 py-2.5" : "px-4 py-4 sm:px-6"
            )}
          >
            {/* Logo */}
            <Link href="/" className="group flex shrink-0 items-center gap-2.5">
              <div
                className={clsx(
                  "flex items-center justify-center rounded-xl bg-btn-gradient text-white transition-all duration-500",
                  scrolled ? "h-8 w-8 shadow-neon/30" : "h-9 w-9 shadow-neon/50"
                )}
              >
                <Shield className={clsx("transition-all duration-500", scrolled ? "h-4 w-4" : "h-5 w-5")} />
              </div>
              <span
                className={clsx(
                  "font-bold tracking-tight transition-all duration-500 group-hover:text-gradient",
                  scrolled ? "text-base" : "text-lg"
                )}
              >
                Blackrocq
              </span>
            </Link>

            {/* Center nav links (desktop) */}
            <nav className="hidden items-center gap-0.5 md:flex">
              {primaryLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={clsx(
                    "rounded-full px-3 py-1.5 text-[13px] font-medium transition-all duration-200",
                    pathname === link.href
                      ? "bg-white/10 text-white"
                      : "text-slate-400 hover:bg-white/5 hover:text-white"
                  )}
                >
                  {link.label}
                </Link>
              ))}

              {/* More dropdown */}
              <div className="relative" ref={moreRef}>
                <button
                  onClick={() => setMoreOpen((v) => !v)}
                  className={clsx(
                    "rounded-full px-2.5 py-1.5 text-[13px] font-medium transition-all duration-200",
                    moreOpen || moreLinks.some((l) => l.href === pathname)
                      ? "bg-white/10 text-white"
                      : "text-slate-400 hover:bg-white/5 hover:text-white"
                  )}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
                {moreOpen && (
                  <div className="absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 rounded-xl border border-white/10 bg-surface-dark/95 py-1.5 shadow-2xl backdrop-blur-2xl">
                    {moreLinks.map((link) => (
                      <Link
                        key={link.href}
                        href={link.href}
                        className={clsx(
                          "block whitespace-nowrap px-5 py-2 text-sm font-medium transition-all duration-150",
                          pathname === link.href
                            ? "bg-white/10 text-white"
                            : "text-slate-400 hover:bg-white/5 hover:text-white"
                        )}
                      >
                        {link.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </nav>

            {/* Right side */}
            <div className="flex shrink-0 items-center gap-2.5">
              <button
                onClick={toggleGlobal}
                className={clsx(
                  "rounded-full transition-all duration-500",
                  scrolled ? "p-2" : "p-2.5",
                  globalHidden
                    ? "text-slate-400 hover:bg-white/5 hover:text-white"
                    : "text-primary hover:bg-primary/10"
                )}
                title={globalHidden ? "Show amounts" : "Hide amounts"}
              >
                {globalHidden ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>

              {/* Mobile hamburger button */}
              <button
                onClick={() => setMobileOpen((prev) => !prev)}
                className="rounded-full p-2 text-slate-400 hover:bg-white/5 hover:text-white md:hidden"
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>

              <div className="hidden sm:block">
                <ConnectButton />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile slide-out menu */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[60] md:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          {/* Panel */}
          <div className="absolute right-0 top-0 h-full w-72 border-l border-white/10 bg-surface-dark/95 p-6 shadow-2xl backdrop-blur-2xl">
            <div className="mb-6 flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Menu</span>
              <button
                onClick={() => setMobileOpen(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex flex-col gap-1">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={clsx(
                    "rounded-xl px-4 py-2.5 text-sm font-medium transition-all duration-200",
                    pathname === link.href
                      ? "bg-white/10 text-white"
                      : "text-slate-400 hover:bg-white/5 hover:text-white"
                  )}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
            <div className="mt-6">
              <ConnectButton />
            </div>
          </div>
        </div>
      )}

      {/* Spacer so content doesn't hide behind the fixed navbar + banner */}
      <div className="h-24" />
    </>
  );
}

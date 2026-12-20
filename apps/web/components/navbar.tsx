"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SearchPalette } from "@/components/search-palette";
import { Search, Menu, X, DownloadCloud } from "lucide-react";
import { usePwa } from "@/lib/pwa-context";

const CENTER_NAV_LINKS = [
  { label: "Merge PDF", href: "/convert/merge-pdf" },
  { label: "Split PDF", href: "/convert/split-pdf" },
  { label: "Compress PDF", href: "/compress?tab=pdf" },
  { label: "Convert PDF", href: "/pdf-tools" },
  { label: "AI Enhancer", href: "/tools/enhance" },
  { label: "All Tools", href: "/tools" },
];

const MOBILE_EXTRA_LINKS = [
  { label: "Image Converter", href: "/convert/images" },
  { label: "Video Converter", href: "/convert/video" },
  { label: "Audio Converter", href: "/convert/audio" },
  { label: "ZIP Archive Studio", href: "/tools/archive" },
  { label: "Conversion History", href: "/history" },
  { label: "My Workspace", href: "/account" },
  { label: "About & Privacy", href: "/about" },
];

export function Navbar() {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isInstallable, isInstalled, promptInstall } = usePwa();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const isLinkActive = (href: string) => {
    const basePath = href.split("?")[0];
    if (basePath === "/") return pathname === "/";
    return pathname === basePath || pathname.startsWith(`${basePath}/`);
  };

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <svg
              className="h-8 w-8"
              viewBox="0 0 36 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M18 4C11.3726 4 6 9.37258 6 16H14C14 13.7909 15.7909 12 18 12H26V4H18Z"
                fill="#EE5448"
              />
              <path
                d="M18 32C24.6274 32 30 26.6274 30 20H22C22 22.2091 20.2091 24 18 24H10V32H18Z"
                fill="#23272F"
              />
              <rect x="6" y="16" width="12" height="5" rx="2.5" fill="#EE5448" />
              <rect x="18" y="15" width="12" height="5" rx="2.5" fill="#23272F" />
            </svg>
            <span className="text-lg font-semibold tracking-tight text-[#181A20]">
              SwitchRX
            </span>
          </Link>

          {/* Center Nav Links */}
          <nav className="hidden lg:flex items-center gap-5 xl:gap-6 whitespace-nowrap text-sm font-medium">
            {CENTER_NAV_LINKS.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`transition-colors ${
                    active
                      ? "text-[#C2372D]"
                      : "text-slate-600 hover:text-[#181A20]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-3 sm:gap-4 whitespace-nowrap">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 text-xs font-medium text-slate-600 hover:border-slate-300 hover:bg-slate-100/80 hover:text-[#181A20] transition-colors cursor-pointer"
              title="Search tools (Ctrl+K)"
              aria-label="Search tools"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="hidden lg:inline">Search</span>
              <kbd className="hidden xl:inline rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                Ctrl K
              </kbd>
            </button>

            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={() => promptInstall()}
                className="hidden lg:inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                title="Install SwitchRX offline app"
              >
                <DownloadCloud className="h-4 w-4" />
                <span>Install</span>
              </button>
            )}

            <Link
              href="/history"
              className="hidden xl:inline-block text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
            >
              History
            </Link>

            <Link
              href="/account"
              className="hidden sm:inline-flex h-9 items-center rounded-lg bg-[#D63F33] px-4 text-sm font-medium text-white hover:bg-[#C2372D] transition-colors"
            >
              Workspace
            </Link>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              aria-label="Toggle Menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Clean White Mobile Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200/90 bg-white px-4 py-4 shadow-md">
            <div className="grid grid-cols-1 gap-1">
              {[...CENTER_NAV_LINKS, ...MOBILE_EXTRA_LINKS].map((link) => {
                const active = isLinkActive(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-slate-100 text-[#181A20]"
                        : "text-[#22252A] hover:bg-slate-100"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}

              {isInstallable && !isInstalled && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    promptInstall();
                  }}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-[#EE5448] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#dc4438] transition-colors cursor-pointer"
                >
                  <DownloadCloud className="h-4 w-4" />
                  <span>Install Offline App</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <SearchPalette isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}

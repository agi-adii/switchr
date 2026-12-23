"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronDown, History, Home, LayoutGrid, Menu, Repeat, Search, X } from "lucide-react";
import { InstallButton } from "@/components/install-button";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { buttonClass } from "@/components/ui/button";
import { TOOL_CATEGORIES, toolsIn } from "@/lib/tools-catalog";
import { cn } from "@/lib/utils";

const SearchDialog = dynamic(() => import("@/components/search-dialog").then((m) => m.SearchDialog), { ssr: false });

const TOOLS_PER_CATEGORY = 5;

export function Navbar() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const close = () => setMenuOpen(false);
  const current = (href: string) => (pathname === href ? ("page" as const) : undefined);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-1 px-4 sm:gap-2 sm:px-6">
        <Link href="/" onClick={close} aria-label="Switchr home" className="mr-auto inline-flex min-h-11 items-center lg:mr-6">
          <Logo />
        </Link>

        <button
          ref={menuButton}
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="tools-menu"
          className={buttonClass({ variant: "quiet", className: "text-foreground max-lg:hidden" })}
        >
          Tools
          <ChevronDown className={cn("h-4 w-4 transition-transform", menuOpen && "rotate-180")} />
        </button>
        <Link
          href="/history"
          onClick={close}
          aria-current={current("/history")}
          className={buttonClass({
            variant: "quiet",
            className: "text-foreground aria-[current]:bg-muted max-lg:hidden lg:mr-auto",
          })}
        >
          History
        </Link>

        <button
          type="button"
          onClick={() => {
            close();
            setSearchOpen(true);
          }}
          aria-label="Search tools"
          aria-keyshortcuts="Control+K Meta+K"
          className={buttonClass({ className: "text-muted-foreground max-lg:w-11 max-lg:border-0 max-lg:px-0 lg:w-56 lg:justify-start" })}
        >
          <Search className="h-5 w-5 lg:h-4 lg:w-4" />
          <span className="max-lg:hidden">Search tools</span>
          <kbd className="ml-auto font-sans text-xs max-lg:hidden">Ctrl K</kbd>
        </button>
        <ThemeToggle />
        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-controls="tools-menu"
          aria-label="Menu"
          className={buttonClass({ variant: "quiet", size: "icon", className: "-mr-2 lg:hidden" })}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <>
          <div className="fixed inset-0 top-16 bg-black/30" onClick={close} aria-hidden />
          <nav
            id="tools-menu"
            aria-label="Tools"
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem-var(--tabbar))] overflow-y-auto border-b border-border bg-card shadow-pop"
          >
            <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6 lg:py-6">
              <ul className="lg:grid lg:grid-cols-6 lg:gap-6">
                {TOOL_CATEGORIES.map(({ id, label, icon: Icon }) => (
                  <li key={id} className="max-lg:border-b max-lg:border-border">
                    <Link
                      href={`/tools?category=${id}`}
                      onClick={close}
                      className="flex min-h-12 items-center gap-3 font-semibold hover:text-ink lg:min-h-11"
                    >
                      <Icon className="h-5 w-5 text-muted-foreground lg:hidden" aria-hidden />
                      {label}
                      <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground lg:hidden" aria-hidden />
                    </Link>
                    <ul className="max-lg:hidden">
                      {toolsIn(id)
                        .slice(0, TOOLS_PER_CATEGORY)
                        .map((tool) => (
                          <li key={tool.id}>
                            <Link
                              href={tool.href}
                              onClick={close}
                              aria-current={current(tool.href)}
                              className="flex min-h-9 items-center text-sm text-muted-foreground hover:text-foreground hover:underline aria-[current]:font-semibold aria-[current]:text-ink"
                            >
                              {tool.title}
                            </Link>
                          </li>
                        ))}
                    </ul>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-2 pt-3 lg:mt-4 lg:border-t lg:border-border">
                <Link href="/tools" onClick={close} aria-current={current("/tools")} className={buttonClass()}>
                  All tools
                </Link>
                <Link href="/about" onClick={close} className={buttonClass({ variant: "quiet" })}>
                  About
                </Link>
                <Link href="/faq" onClick={close} className={buttonClass({ variant: "quiet" })}>
                  Help
                </Link>
                <InstallButton />
              </div>
            </div>
          </nav>
        </>
      )}

      {searchOpen && <SearchDialog onClose={() => setSearchOpen(false)} />}
    </header>
  );
}

const TABS = [
  { label: "Home", href: "/", icon: Home, covers: [] },
  { label: "Convert", href: "/convert", icon: Repeat, covers: ["/convert"] },
  { label: "All tools", href: "/tools", icon: LayoutGrid, covers: ["/tools", "/pdf-tools", "/compress"] },
  { label: "History", href: "/history", icon: History, covers: ["/history"] },
];

/** The phone tab bar. Its height is the --tabbar token, which sticky buttons sit above. */
export function TabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 h-[var(--tabbar)] border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid h-full grid-cols-4">
        {TABS.map(({ label, href, icon: Icon, covers }) => {
          const active =
            pathname === href || covers.some((start) => pathname === start || pathname.startsWith(`${start}/`));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 text-xs font-medium",
                  active ? "text-ink" : "text-muted-foreground"
                )}
              >
                <Icon className="h-5 w-5" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

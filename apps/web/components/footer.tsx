import Link from "next/link";
import { InstallButton } from "@/components/install-button";
import { Logo } from "@/components/logo";
import { TOOL_CATEGORIES } from "@/lib/tools-catalog";

const PAGES = [
  { label: "About", href: "/about" },
  { label: "Questions", href: "/faq" },
  { label: "Contact", href: "/contact" },
  { label: "Privacy policy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Source code", href: "https://github.com/agi-adii/switchr" },
];

const linkClass = "inline-flex min-h-11 min-w-11 items-center text-muted-foreground hover:text-foreground hover:underline md:min-h-9";

export function Footer() {
  return (
    <footer className="border-t border-border bg-card text-sm">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-10 sm:px-6 md:grid-cols-4">
        <div className="col-span-2">
          <Logo />
          <p className="mt-3 max-w-xs text-muted-foreground">Free file tools that run in your browser.</p>
          <div className="-ml-4 mt-2">
            <InstallButton />
          </div>
        </div>
        <nav aria-label="Tool categories">
          <h2 className="type-h3 mb-1">Tools</h2>
          <ul>
            {TOOL_CATEGORIES.map(({ id, label }) => (
              <li key={id}>
                <Link href={`/tools?category=${id}`} className={linkClass}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="About this site">
          <h2 className="type-h3 mb-1">Switchr</h2>
          <ul>
            {PAGES.map(({ label, href }) => (
              <li key={href}>
                <Link href={href} className={linkClass}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <p className="border-t border-border px-4 py-5 text-center text-muted-foreground">
        © {new Date().getFullYear()} Switchr, made by agi-adii
      </p>
    </footer>
  );
}

import Link from "next/link";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
      <ol className="flex flex-wrap items-center gap-x-1">
        {[{ label: "Home", href: "/" }, ...items].map(({ label, href }) => (
          <li key={label} className="flex items-center gap-1">
            {href ? (
              <>
                <Link href={href} className="inline-flex min-h-11 min-w-11 items-center hover:text-foreground hover:underline">
                  {label}
                </Link>
                <ChevronRight className="h-4 w-4" aria-hidden />
              </>
            ) : (
              <span aria-current="page">{label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

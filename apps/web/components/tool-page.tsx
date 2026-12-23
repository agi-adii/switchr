import type { ReactNode } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { FaqList } from "@/components/faq-list";
import { ToolJsonLd } from "@/components/seo/json-ld";
import { ToolGrid } from "@/components/tool-card";
import type { ToolPageContent } from "@/lib/tool-pages";
import type { CatalogTool } from "@/lib/tools-catalog";

/** The layout of every tool page: what it does, the tool, then help below it. */
export function ToolPage({
  page,
  heading,
  related,
  children,
}: {
  page: ToolPageContent;
  /** Replaces the page's own heading, for headings that depend on the address. */
  heading?: ReactNode;
  related: CatalogTool[];
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-16 pt-2 sm:px-6 sm:pt-4">
      <ToolJsonLd page={page} />
      <Breadcrumbs items={[{ label: "All tools", href: "/tools" }, { label: page.name }]} />

      <header className="mb-5 mt-2 sm:mb-6">
        <h1 className="type-h1">{heading ?? page.h1}</h1>
        <p className="mt-2 text-base text-muted-foreground sm:text-lg">{page.intro}</p>
        <p className="mt-2 flex gap-1.5 text-sm text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
          <span>
            Files are processed on your device, not uploaded.{" "}
            <Link href="/about#check" className="whitespace-nowrap py-3 underline underline-offset-4 hover:text-foreground">
              How to check
            </Link>
          </span>
        </p>
      </header>

      {children}

      <div className="mt-14 space-y-12">
        <section aria-labelledby="how-to">
          <h2 id="how-to" className="type-h2">
            {page.howToTitle}
          </h2>
          <ol className="mt-4 grid gap-5 sm:grid-cols-3">
            {page.steps.map((step, i) => (
              <li key={step.name} id={`step-${i + 1}`} className="flex gap-3 sm:block">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-input text-sm font-semibold" aria-hidden>
                  {i + 1}
                </span>
                <div className="sm:mt-3">
                  <h3 className="type-h3">{step.name}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="about-tool">
          <h2 id="about-tool" className="type-h2">
            Good to know
          </h2>
          <p className="mt-3 max-w-3xl leading-relaxed text-muted-foreground">{page.about}</p>
        </section>

        {page.faqs.length > 0 && (
          <section aria-labelledby="questions">
            <h2 id="questions" className="type-h2 mb-4">
              Questions
            </h2>
            <FaqList faqs={page.faqs} />
          </section>
        )}

        {related.length > 0 && (
          <section aria-labelledby="related">
            <h2 id="related" className="type-h2 mb-4">
              Related tools
            </h2>
            <ToolGrid tools={related} className="lg:grid-cols-2" />
          </section>
        )}
      </div>
    </div>
  );
}

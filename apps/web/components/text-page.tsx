import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";

/** Layout for pages that are mostly text. */
export function TextPage({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-2 sm:px-6 sm:pt-4">
      <Breadcrumbs items={[{ label: title }]} />
      <h1 className="type-h1 mt-2">{title}</h1>
      <p className="mt-3 text-muted-foreground sm:text-lg">{intro}</p>
      <div className="mt-10 space-y-10 leading-relaxed [&_a:not([class])]:font-medium [&_a:not([class])]:underline [&_a:not([class])]:underline-offset-4 [&_li]:mt-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </div>
  );
}

export function TextSection({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id}>
      <h2 className="type-h2">{title}</h2>
      {children}
    </section>
  );
}

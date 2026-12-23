import { ChevronDown } from "lucide-react";

export interface Faq {
  question: string;
  answer: string;
}

export function FaqList({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="surface divide-y divide-border">
      {faqs.map(({ question, answer }) => (
        <details key={question} className="group">
          <summary className="flex min-h-13 list-none items-center justify-between gap-4 px-4 py-3 font-medium sm:px-5 [&::-webkit-details-marker]:hidden">
            {question}
            <ChevronDown
              className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <p className="max-w-3xl px-4 pb-4 leading-relaxed text-muted-foreground sm:px-5">{answer}</p>
        </details>
      ))}
    </div>
  );
}

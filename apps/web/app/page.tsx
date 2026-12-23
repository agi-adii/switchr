import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FaqList } from "@/components/faq-list";
import { FileFinder } from "@/components/file-finder";
import { HomeSearch } from "@/components/home-search";
import { FaqJsonLd, ToolListJsonLd } from "@/components/seo/json-ld";
import { ToolGrid } from "@/components/tool-card";
import { ToolSearch } from "@/components/tool-search";
import { POPULAR_TOOLS, TOOL_CATEGORIES, TOOL_COUNT, TOOLS_CATALOG, toolsIn } from "@/lib/tools-catalog";

const STEPS = [
  { name: "Choose a file", text: "Drop it above, or pick a tool first. No account needed." },
  { name: "Pick what to do", text: "Convert it, make it smaller, merge it, lock it and more." },
  { name: "Download the result", text: "It is saved to your device. There are no watermarks." },
];

const FAQS = [
  {
    question: "Is Switchr really free?",
    answer: "Yes. Every tool is free, with no account, no daily limit and no watermark.",
  },
  {
    question: "Is there a file size limit?",
    answer:
      "Not a fixed one. Your device's memory sets the limit, because that is where the work happens. A computer copes with larger files than a phone, and you get a warning before a very large job.",
  },
  {
    question: "How do I open iPhone HEIC photos on Windows?",
    answer: "Use HEIC to JPG. Add the photos, convert them, and the JPGs open on any computer or website.",
  },
  {
    question: "Can I use it without an internet connection?",
    answer:
      "Yes, for tools you have used before. The first time you use one, your browser downloads what it needs and keeps it.",
  },
  {
    question: "Which files can I convert?",
    answer:
      "PDF, Word, PowerPoint, web page and text files; JPG, PNG, WebP, HEIC, AVIF, SVG, GIF and BMP images; common video and audio formats; and JSON, CSV, XML and ZIP.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
      <ToolListJsonLd name="Free file tools" tools={TOOLS_CATALOG} />
      <FaqJsonLd faqs={FAQS} />

      <section aria-label="Start" className="mx-auto max-w-3xl pb-14 pt-8 text-center sm:pt-14">
        <h1 className="type-h1 sm:text-5xl">Convert, compress and protect files without uploading them</h1>
        <div className="mt-6 sm:mt-8">
          <FileFinder />
        </div>
        <div className="mt-3">
          <Suspense fallback={<ToolSearch />}>
            <HomeSearch />
          </Suspense>
        </div>
      </section>

      <div className="space-y-16">
        <section aria-labelledby="popular">
          <SectionHeading id="popular" title="Popular tools" href="/tools" link={`All ${TOOL_COUNT} tools`} />
          <ToolGrid tools={POPULAR_TOOLS} />
        </section>

        <section aria-labelledby="categories">
          <h2 id="categories" className="type-h2 mb-4">
            Browse by file type
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOOL_CATEGORIES.map(({ id, label, icon: Icon, desc }) => (
              <li key={id} className="surface flex flex-col p-5">
                <h3 className="type-h3 flex items-center gap-2">
                  <Icon className="h-5 w-5 text-muted-foreground" strokeWidth={1.75} aria-hidden />
                  {label}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
                <ul className="mt-2 flex-1">
                  {toolsIn(id)
                    .filter((tool) => !POPULAR_TOOLS.includes(tool))
                    .slice(0, 4)
                    .map((tool) => (
                      <li key={tool.id}>
                        <Link href={tool.href} className="flex min-h-11 items-center text-sm font-medium hover:underline sm:min-h-9">
                          {tool.title}
                        </Link>
                      </li>
                    ))}
                </ul>
                <Link
                  href={`/tools?category=${id}`}
                  className="mt-2 inline-flex min-h-11 items-center gap-1.5 self-start text-sm font-medium text-ink hover:underline"
                >
                  View all {toolsIn(id).length}
                  <span className="sr-only"> {label} tools</span>
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="how">
          <h2 id="how" className="type-h2 mb-5">
            How it works
          </h2>
          <ol className="grid gap-5 sm:grid-cols-3">
            {STEPS.map(({ name, text }, i) => (
              <li key={name} className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-input text-sm font-semibold" aria-hidden>
                  {i + 1}
                </span>
                <div>
                  <h3 className="type-h3 pt-1">{name}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="privacy" className="surface p-5 sm:p-8">
          <h2 id="privacy" className="type-h2">
            Check for yourself that files stay with you
          </h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            The tools run inside your browser, so your files have no reason to leave your device. You can test that:
          </p>
          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            <div>
              <h3 className="type-h3">Turn off your internet</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Convert one file so the tool is loaded. Switch off Wi-Fi and convert another. It still works.
              </p>
            </div>
            <div>
              <h3 className="type-h3">Watch the network</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                On a computer, press F12 and open the Network tab. Convert a file. No request carries it away.
              </p>
            </div>
          </div>
          <p className="mt-5 max-w-2xl text-sm text-muted-foreground">
            There is one exception, and you choose it: Send to phone uploads a finished file for 15 minutes, after asking you.{" "}
            <Link href="/about#check" className="font-medium text-foreground underline underline-offset-4">
              Step-by-step check
            </Link>
          </p>
        </section>

        <section aria-labelledby="questions">
          <SectionHeading id="questions" title="Questions" href="/faq" link="More answers" />
          <FaqList faqs={FAQS} />
        </section>
      </div>
    </div>
  );
}

function SectionHeading({ id, title, href, link }: { id: string; title: string; href: string; link: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-4">
      <h2 id={id} className="type-h2">
        {title}
      </h2>
      <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-ink hover:underline">
        {link}
        <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </div>
  );
}

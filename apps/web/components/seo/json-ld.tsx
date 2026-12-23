import { SITE_URL, getAbsoluteUrl } from "@/lib/site-config";
import type { Faq } from "@/components/faq-list";
import type { ToolPageContent } from "@/lib/tool-pages";
import type { CatalogTool } from "@/lib/tools-catalog";

/** Structured data for search engines. It must only repeat what the visible page says. */

function Script({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c"),
      }}
    />
  );
}

const FREE = {
  "@type": "Offer",
  price: "0",
  priceCurrency: "USD",
  availability: "https://schema.org/InStock",
};

const faqPage = (faqs: Faq[]) => ({
  "@type": "FAQPage",
  mainEntity: faqs.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
});

/** On every page: who runs the site and how to search it. */
export function JsonLd() {
  return (
    <Script
      data={{
        "@graph": [
          {
            "@type": "Organization",
            "@id": `${SITE_URL}/#organization`,
            name: "Switchr",
            url: SITE_URL,
            logo: { "@type": "ImageObject", url: `${SITE_URL}/icon-512.png`, width: 512, height: 512 },
            sameAs: ["https://github.com/agi-adii/switchr"],
          },
          {
            "@type": "WebSite",
            "@id": `${SITE_URL}/#website`,
            name: "Switchr",
            // The site used to show this name, so people may still search for it.
            alternateName: "SwitchRX",
            url: SITE_URL,
            publisher: { "@id": `${SITE_URL}/#organization` },
            inLanguage: "en-US",
            description: "Free file tools that run in your browser: PDF, image, video, audio, documents, data and ZIP.",
            potentialAction: {
              "@type": "SearchAction",
              target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/?q={search_term_string}` },
              "query-input": "required name=search_term_string",
            },
          },
          {
            "@type": "WebApplication",
            "@id": `${SITE_URL}/#webapp`,
            name: "Switchr",
            url: SITE_URL,
            applicationCategory: "UtilitiesApplication",
            operatingSystem: "Any device with a modern web browser",
            browserRequirements: "Requires JavaScript and WebAssembly.",
            isAccessibleForFree: true,
            publisher: { "@id": `${SITE_URL}/#organization` },
            description: "Convert, compress, merge, split and protect files in your browser, without uploading them.",
            offers: FREE,
          },
        ],
      }}
    />
  );
}

export function FaqJsonLd({ faqs }: { faqs: Faq[] }) {
  return <Script data={faqPage(faqs)} />;
}

export function ToolListJsonLd({ name, tools }: { name: string; tools: CatalogTool[] }) {
  return (
    <Script
      data={{
        "@type": "ItemList",
        name,
        numberOfItems: tools.length,
        itemListElement: tools.map((tool, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: tool.title,
          description: tool.desc,
          url: getAbsoluteUrl(tool.href),
        })),
      }}
    />
  );
}

export function ToolJsonLd({ page }: { page: ToolPageContent }) {
  const url = getAbsoluteUrl(page.path);
  return (
    <>
      <Script
        data={{
          "@type": "WebApplication",
          name: `${page.name} - Switchr`,
          url,
          applicationCategory: "UtilitiesApplication",
          operatingSystem: "Any device with a modern web browser",
          browserRequirements: "Requires JavaScript and WebAssembly.",
          description: page.metaDescription,
          isAccessibleForFree: true,
          publisher: { "@id": `${SITE_URL}/#organization` },
          offers: FREE,
        }}
      />
      <Script
        data={{
          "@type": "HowTo",
          name: page.howToTitle,
          description: page.intro,
          step: page.steps.map((step, i) => ({
            "@type": "HowToStep",
            position: i + 1,
            name: step.name,
            text: step.text,
            url: `${url}#step-${i + 1}`,
          })),
        }}
      />
      {page.faqs.length > 0 && <Script data={faqPage(page.faqs)} />}
      <Script
        data={{
          "@type": "BreadcrumbList",
          itemListElement: [
            { name: "Home", item: SITE_URL },
            { name: "All tools", item: getAbsoluteUrl("/tools") },
            { name: page.name, item: url },
          ].map((crumb, i) => ({ "@type": "ListItem", position: i + 1, ...crumb })),
        }}
      />
    </>
  );
}

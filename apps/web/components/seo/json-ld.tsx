import React from "react";
import { SITE_URL, getAbsoluteUrl } from "@/lib/site-config";

interface JsonLdProps {
  faqs?: Array<{ question: string; answer: string }>;
}

export function JsonLd({ faqs }: JsonLdProps) {
  const siteUrl = SITE_URL;

  const graphSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: "Switchr",
        alternateName: ["SwitchRX", "Switchr File Converter"],
        url: siteUrl,
        logo: {
          "@type": "ImageObject",
          url: `${siteUrl}/icon-512.png`,
          width: 512,
          height: 512,
        },
        description:
          "Creator of 100% client-side, privacy-first in-browser file conversion, compression, AI image upscaling, and PDF tools powered by WebAssembly.",
        sameAs: ["https://github.com/agi-adii/switchr"],
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: "Switchr",
        alternateName: "SwitchRX — Free Online File Converter & PDF Suite",
        url: siteUrl,
        publisher: { "@id": `${siteUrl}/#organization` },
        inLanguage: "en-US",
        description:
          "Free, private, in-browser file converter and PDF suite powered by WebAssembly with zero cloud uploads.",
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${siteUrl}/?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "WebApplication",
        "@id": `${siteUrl}/#webapp`,
        name: "Switchr Universal File Converter & PDF Suite",
        alternateName: "SwitchRX",
        url: siteUrl,
        applicationCategory: "UtilitiesApplication",
        applicationSubCategory: "File Converter & PDF Editor",
        operatingSystem:
          "All (Windows, macOS, Linux, ChromeOS, Android, iOS — Modern Web Browser)",
        browserRequirements:
          "Requires JavaScript, HTML5 Canvas, and WebAssembly support.",
        isAccessibleForFree: true,
        publisher: { "@id": `${siteUrl}/#organization` },
        description:
          "Convert, merge, split, compress, protect, unlock, and AI-enhance PDFs, images, videos, audio, documents, structured data, and ZIP archives 100% locally in your browser with zero server uploads.",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
          availability: "https://schema.org/InStock",
        },
        featureList: [
          "100% Client-Side WebAssembly & WebGPU In-Browser Processing",
          "Zero Server File Uploads — Total Document & Photo Confidentiality",
          "PDF Suite: Merge PDF, Split PDF, Compress PDF, AES-128 Protect & Unlock PDF",
          "Image Converter: HEIC, WebP, PNG, JPG, AVIF, SVG, BMP, GIF",
          "AI Photo Enhancer: Real-ESRGAN 4K Neural Super-Resolution",
          "FFmpeg WASM Video & Audio Transcoder: MP4, WebM, MOV, MKV, GIF, MP3, WAV, FLAC, AAC, OGG",
          "Office & Data Converters: DOCX, PPTX, PPT, HTML, TXT, JSON, CSV, XML",
          "ZIP Archive Creator & Extractor + Offline-Ready PWA",
        ],
      },
    ],
  };

  const faqSchema =
    faqs && faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: f.answer,
            },
          })),
        }
      : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(graphSchema) }}
      />
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}
    </>
  );
}

export interface HomepageJsonLdProps {
  tools: Array<{ name: string; url: string; description: string }>;
  faqs: Array<{ question: string; answer: string }>;
}

export function HomepageJsonLd({ tools, faqs }: HomepageJsonLdProps) {
  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Free Online File Conversion & PDF Tools",
    description:
      "Complete directory of 100% client-side PDF, image, AI photo enhancer, video, audio, document, data, and ZIP archive tools.",
    numberOfItems: tools.length,
    itemListElement: tools.map((t, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: t.name,
      description: t.description,
      url: t.url.startsWith("http") ? t.url : getAbsoluteUrl(t.url),
    })),
  };

  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: f.answer,
      },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
    </>
  );
}

export interface ToolJsonLdProps {
  name: string;
  description: string;
  url: string;
  category?: string;
  features?: string[];
  howTo?: Array<{ name: string; text: string }>;
  faqs?: Array<{ question: string; answer: string }>;
  breadcrumbs?: Array<{ name: string; url: string }>;
}

export function ToolJsonLd({
  name,
  description,
  url,
  category = "UtilitiesApplication",
  features = [],
  howTo,
  faqs,
  breadcrumbs,
}: ToolJsonLdProps) {
  const canonicalUrl = url.startsWith("http") ? url : getAbsoluteUrl(url);

  const appSchema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name,
    url: canonicalUrl,
    applicationCategory: category,
    operatingSystem:
      "All (Web Browser, Chrome, Safari, Edge, Firefox, Android, iOS)",
    description,
    isAccessibleForFree: true,
    browserRequirements: "Requires JavaScript. HTML5 Canvas & WebAssembly support.",
    publisher: {
      "@id": `${SITE_URL}/#organization`,
    },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
    },
    featureList: [
      "100% In-Browser Client-Side Execution",
      "Zero File Uploads to External Cloud Servers",
      "No File Size Caps or Daily Usage Limits",
      ...features,
    ],
  };

  const howToSchema =
    howTo && howTo.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "HowTo",
          name: `How to use ${name}`,
          description,
          totalTime: "PT15S",
          step: howTo.map((step, idx) => ({
            "@type": "HowToStep",
            position: idx + 1,
            name: step.name,
            text: step.text,
            url: `${canonicalUrl}#step-${idx + 1}`,
          })),
        }
      : null;

  const faqSchema =
    faqs && faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: f.answer,
            },
          })),
        }
      : null;

  const breadcrumbSchema =
    breadcrumbs && breadcrumbs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: breadcrumbs.map((crumb, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: crumb.name,
            item: crumb.url.startsWith("http")
              ? crumb.url
              : getAbsoluteUrl(crumb.url),
          })),
        }
      : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema) }}
      />
      {howToSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(howToSchema) }}
        />
      )}
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}
      {breadcrumbSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
        />
      )}
    </>
  );
}

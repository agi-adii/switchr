import Link from "next/link";
import { FaqList } from "@/components/faq-list";
import { FaqJsonLd } from "@/components/seo/json-ld";
import { TextPage, TextSection } from "@/components/text-page";
import { pageMetadata } from "@/lib/tool-pages";

export const metadata = pageMetadata({
  path: "/faq",
  title: "Questions and Answers",
  description: "Answers about privacy, file sizes, quality, formats and using Switchr offline.",
  image: { title: "Questions and answers", subtitle: "Privacy, file sizes, quality and offline use" },
});

const GROUPS = [
  {
    title: "Privacy",
    faqs: [
      {
        question: "Are my files uploaded?",
        answer:
          "No. The tools run in your browser, on your device. The only exception is Send to phone, which uploads one finished file for 15 minutes after you confirm it.",
      },
      {
        question: "Do you use cookies or trackers?",
        answer:
          "No tracking cookies, no analytics and no ads. Your browser remembers your history and your light or dark setting, and both stay on your device.",
      },
      {
        question: "How safe is a PDF I protect here?",
        answer:
          "It is locked with AES-256, the strongest encryption PDFs support. The weak point is the password, so use a long one you don't use elsewhere. If you lose it, nobody can open the file, including us.",
      },
    ],
  },
  {
    title: "Files and quality",
    faqs: [
      {
        question: "What is the largest file I can use?",
        answer:
          "There is no fixed limit. The file has to fit in your browser's memory. On a computer, videos up to about 200 MB and PDFs or audio up to about 100 MB usually work. Phones manage about half of that.",
      },
      {
        question: "Can I convert several files at once?",
        answer:
          "Yes, with most tools. Add all the files, press the button once, and download the results one by one or together in a ZIP.",
      },
      {
        question: "Will my file lose quality?",
        answer:
          "It depends on the format. PNG, WAV, FLAC and ZIP keep everything. JPG, MP3 and most video formats leave out detail to save space. Merging, splitting and protecting a PDF doesn't change its pages.",
      },
      {
        question: "Why did my file fail?",
        answer:
          "Most often it is locked, damaged or too large for your device's memory. The message tells you which. Try opening the file normally first, and use a computer for very large files.",
      },
    ],
  },
  {
    title: "Using Switchr",
    faqs: [
      {
        question: "Does it work offline?",
        answer:
          "Yes, for tools you have already used. The first use downloads what the tool needs: about 30 MB for video, audio and AI enlarging, and much less for the others.",
      },
      {
        question: "Can I install it like an app?",
        answer:
          "Yes. In Chrome or Edge, use the install icon in the address bar. On an iPhone or iPad, open the Share menu in Safari and choose Add to Home Screen.",
      },
      {
        question: "Do I need an account?",
        answer: "No. There are no accounts, and every tool is free.",
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <TextPage title="Questions and answers" intro="Privacy, file sizes, quality and offline use.">
      <FaqJsonLd faqs={GROUPS.flatMap(({ faqs }) => faqs)} />
      {GROUPS.map(({ title, faqs }) => (
        <TextSection key={title} title={title}>
          <div className="mt-4">
            <FaqList faqs={faqs} />
          </div>
        </TextSection>
      ))}
      <p>
        Didn&apos;t find it? <Link href="/contact">Get in touch</Link>.
      </p>
    </TextPage>
  );
}
